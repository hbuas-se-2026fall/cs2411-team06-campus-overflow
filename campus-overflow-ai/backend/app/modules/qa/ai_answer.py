# qa/ai_answer.py — AI 回答自动编排（需求语义：提问即自动 RAG 生成，独立卡片仅供参考）
#
# - 提问创建后后台调用 Agent /agent/tasks/answer_assist（转发触发用户的 Bearer），
#   结果写回 answers.is_ai 行（generating → ready/failed），不阻塞提问请求。
# - 「追问」：AI 回答评论区里的提问（该线程所有评论都视作追问），
#   同一任务续答后落为二级回复（挂在该追问所在的顶级评论下）。
# - glm-5.3 全链路可达 3 分钟以上，调用超时放宽到 520s，失败态可由前端重试。
import asyncio
import logging
import uuid

import httpx

from app.core.config import settings
from app.db.session import SessionLocal
from app.modules.identity import domain as identity_domain
from app.modules.identity import repository as identity_repository
from app.modules.qa import domain as qa_domain
from app.modules.qa import repository

logger = logging.getLogger(__name__)

AI_USERNAME = identity_domain.AI_SYSTEM_USERNAME
AI_EMAIL = identity_domain.AI_SYSTEM_EMAIL
# 不可登录占位哈希：任何口令都验不过，账号仅供 AI 内容署名
AI_PASSWORD_HASH = identity_domain.AI_SYSTEM_PASSWORD_HASH
AGENT_TASK_TIMEOUT_S = 520.0
# Agent 槽位忙/审计瞬断会回 503：后台任务退避重试，别把生成中的卡片直接判失败
AGENT_BUSY_RETRIES = 2
AGENT_BUSY_BACKOFF_S = 20.0
# 503=槽位忙/审计瞬断；504=上游模型偶发超时（run 已死，重开新 run 重试）
AGENT_RETRYABLE_STATUS = frozenset({503, 504})

# 生成中把 answer_id → trace_id 记在进程内：进度流据此把 Agent 的运行步骤翻译成阶段文案。
# 重启会丢，丢了退化为「正在检索」这一类粗粒度文案，不影响生成与结果。
_TRACE_BY_ANSWER: dict[int, str] = {}


def answer_trace_id(answer_id: int) -> str | None:
    """取该 AI 回答对应的 Agent trace（用于读取运行事件），未知返回 None。"""
    return _TRACE_BY_ANSWER.get(answer_id)


def describe_progress(db, question_id: int, status: str) -> str:
    """把「生成中」翻译成用户能看懂的阶段文案（依据 Agent 已记录的步骤事件）。"""
    if status == "ready":
        return "已完成"
    if status == "failed":
        return "生成失败"
    answer = repository.get_ai_answer_by_question(db, question_id)
    trace_id = answer_trace_id(answer.id) if answer else None
    if not trace_id:
        return "正在检索课程教材与历史问题"
    events = repository.list_answer_run_events(db, trace_id)
    if not events:
        return "正在规划检索步骤"
    started = sum(1 for event_type, _ in events if event_type == "step_started")
    finished = sum(1 for event_type, _ in events if event_type == "step_succeeded")
    if started > finished:
        return "正在检索课程教材与历史问题"
    return "正在组织答案并核对引用"


def ensure_ai_user(db) -> int:
    """取或建 AI 系统用户（role=student：AI 内容不得冒充教师/管理员）。"""
    existing = identity_repository.find_auth_by_account(db, AI_USERNAME)
    if existing is not None:
        if (existing.username != AI_USERNAME or existing.email != AI_EMAIL
                or existing.password_hash != AI_PASSWORD_HASH
                or existing.role != "student" or existing.status != "active"):
            raise RuntimeError("AI 系统账号标识已被其他账号占用，请联系管理员处理")
        return existing.id
    created = identity_repository.create_user(
        db, AI_USERNAME, AI_EMAIL, AI_PASSWORD_HASH,
    )
    return created.id


def _bearer(token: str) -> str:
    token = (token or "").strip()
    return token if token.lower().startswith("bearer ") else f"Bearer {token}" if token else ""


async def _call_answer_assist(token: str, payload: dict, trace_id: str = "") -> dict:
    """调 Agent answer-assist 任务；返回 data（answerMarkdown/sources/note）。

    503/504（槽位忙/审计瞬断/上游偶发超时）按退避重试最多 AGENT_BUSY_RETRIES 次，其余错误直接抛。
    trace_id 透传给 Agent：进度流要靠它把运行步骤读回来。
    """
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = _bearer(token)
    if trace_id:
        headers["X-Trace-Id"] = trace_id
    body: dict | None = None
    for attempt in range(AGENT_BUSY_RETRIES + 1):
        try:
            async with httpx.AsyncClient(timeout=AGENT_TASK_TIMEOUT_S) as client:
                resp = await client.post(
                    f"{settings.agent_base_url.rstrip('/')}/agent/tasks/answer_assist",
                    json=payload,
                    headers=headers,
                )
                resp.raise_for_status()
                body = resp.json()
            break
        except httpx.HTTPStatusError as exc:
            if (exc.response.status_code not in AGENT_RETRYABLE_STATUS
                    or attempt >= AGENT_BUSY_RETRIES):
                raise
            logger.warning(
                "agent_busy_retry attempt=%s/%s", attempt + 1, AGENT_BUSY_RETRIES
            )
            await asyncio.sleep(AGENT_BUSY_BACKOFF_S * (attempt + 1))
    if not isinstance(body, dict) or body.get("code") not in (200, 0, None):
        raise RuntimeError(f"agent 返回异常：{str(body)[:200]}")
    data = body.get("data") or {}
    return data if isinstance(data, dict) else {}


async def generate_for_question(question_id: int, user_token: str) -> None:
    """后台任务：为提问生成 AI 回答（占位行已随提问入库）；任何异常只记日志不外抛。"""
    db = SessionLocal()
    try:
        question = repository.get_by_id(db, question_id)
        ai_answer = repository.get_ai_answer_by_question(db, question_id)
        if question is None or ai_answer is None:
            return
        payload = {
            "questionTitle": question.title,
            "questionBody": question.body,
            "courseId": question.course_id,
        }
        answer_id = ai_answer.id
        # trace 与 answer 绑定在调用前写入：进度流第一轮就可能来读
        trace_id = uuid.uuid4().hex
        _TRACE_BY_ANSWER[answer_id] = trace_id
        # 外部调用可能持续数分钟，先结束读取事务并归还连接。
        db.close()
        try:
            data = await _call_answer_assist(user_token, payload, trace_id)
            repository.update_ai_answer_result(
                db, answer_id, status="ready",
                body=qa_domain.normalize_ai_markdown(str(data.get("answerMarkdown") or "")),
                sources=list(data.get("sources") or []),
                note=str(data.get("note") or ""),
            )
            db.commit()
        except Exception:
            db.rollback()
            repository.update_ai_answer_result(
                db, answer_id, status="failed",
                note="AI 回答生成失败，请重试",
            )
            db.commit()
            logger.exception("ai_answer_generate_failed question_id=%s", question_id)
    except Exception:
        logger.exception("ai_answer_generate_unexpected question_id=%s", question_id)
    finally:
        db.close()


async def generate_followup_reply(answer_id: int, comment_id: int, user_token: str) -> None:
    """后台任务：追问续答——AI 回答评论区的提问按同一 RAG 任务续答，落为二级回复。"""
    db = SessionLocal()
    try:
        ai_answer = repository.get_answer_by_id(db, answer_id)
        comment = repository.get_comment_by_id(db, comment_id)
        if ai_answer is None or comment is None or not ai_answer.is_ai:
            return
        question = repository.get_by_id(db, ai_answer.question_id)
        if question is None:
            return
        followup = comment.body.strip()
        context = (
            f"原问题标题：{question.title}\n原问题正文：{question.body}\n"
            f"AI 已给出的参考回答：{ai_answer.body}\n\n用户的追问：{followup}"
        )
        payload = {
            "questionTitle": followup[:100] or question.title[:100],
            "questionBody": context[:20000],
            "courseId": question.course_id,
        }
        parent_id = comment.parent_id or comment.id
        # 保存回复所需标识后释放读取连接，写入时会重新获取连接。
        db.close()
        try:
            data = await _call_answer_assist(user_token, payload)
            reply_body = str(data.get("answerMarkdown") or "").strip()
            if not reply_body:
                return
            ai_user_id = ensure_ai_user(db)
            # 模型爱用 <br> 分段：先转真换行再清洗，避免段落被粘成一行
            normalized = qa_domain.normalize_ai_markdown(reply_body)
            # 二级规则：回复不得再被回复；追问若是回复，续答挂在同顶级评论下
            repository.create_comment(
                db,
                body=normalized[:qa_domain.COMMENT_MAX_LEN],
                author_id=ai_user_id,
                question_id=None,
                answer_id=answer_id,
                parent_id=parent_id,
            )
            db.commit()
        except Exception:
            db.rollback()
            logger.exception("ai_followup_failed answer_id=%s comment_id=%s", answer_id, comment_id)
    except Exception:
        logger.exception("ai_followup_unexpected answer_id=%s comment_id=%s", answer_id, comment_id)
    finally:
        db.close()
