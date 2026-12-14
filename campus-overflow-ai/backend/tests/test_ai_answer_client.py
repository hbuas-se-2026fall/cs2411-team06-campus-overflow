# qa/ai_answer._call_answer_assist 单测：Agent 503/504 退避重试，其余错误不重试
import asyncio
from types import SimpleNamespace
from unittest.mock import MagicMock

import httpx
import pytest

from app.modules.identity import domain as identity_domain
from app.modules.identity import service as identity_service
from app.modules.qa import ai_answer

generate_for_question = ai_answer.generate_for_question
generate_followup_reply = ai_answer.generate_followup_reply


def test_system_identity_cannot_be_registered_or_claimed(db_session) -> None:
    from app.modules.identity.models import User

    with pytest.raises(identity_domain.AccountExistsError):
        identity_service.register(db_session, "AI助手", "user@example.com", "password123")
    with pytest.raises(identity_domain.AccountExistsError):
        identity_service.register(
            db_session, "ordinary", "ai-assistant@system.local", "password123",
        )
    user = identity_service.register(db_session, "ordinary", "ordinary@example.com", "password123")
    with pytest.raises(identity_domain.AccountExistsError):
        identity_service.update_profile(
            db_session, user.id, None, None, username="AI助手", submitted_fields={"username"},
        )
    assert db_session.get(User, user.id).username == "ordinary"


def test_system_identity_reused_only_when_verified(db_session) -> None:
    from app.modules.identity.models import User

    user_id = ai_answer.ensure_ai_user(db_session)
    db_session.commit()
    assert ai_answer.ensure_ai_user(db_session) == user_id
    db_session.get(User, user_id).password_hash = "not-a-system-hash"
    db_session.commit()
    with pytest.raises(RuntimeError, match="系统账号标识已被其他账号占用"):
        ai_answer.ensure_ai_user(db_session)


class FakeResponse:
    def __init__(self, status_code: int):
        self.status_code = status_code
        self._payload = {
            "code": 200,
            "data": {
                "answerMarkdown": "参考答案",
                "sources": [{"kind": "question", "id": 1, "title": "t"}],
                "note": "",
            },
        }

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(
                f"HTTP {self.status_code}",
                request=httpx.Request("POST", "http://agent/agent/tasks/answer_assist"),
                response=self,
            )

    def json(self) -> dict:
        return self._payload


def _install_fake_client(monkeypatch, status_codes: list[int]) -> list[int]:
    """把 httpx.AsyncClient 换成按序回预置状态码的假客户端；返回调用计数。"""
    calls: list[int] = []

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def post(self, *args, **kwargs):
            calls.append(1)
            return FakeResponse(status_codes[len(calls) - 1])

    monkeypatch.setattr(ai_answer.httpx, "AsyncClient", FakeClient)
    monkeypatch.setattr(ai_answer, "AGENT_BUSY_BACKOFF_S", 0.0)
    return calls


def test_call_answer_assist_retries_on_503_then_succeeds(monkeypatch) -> None:
    """503 按退避重试，成功后正常返回 data。"""
    calls = _install_fake_client(monkeypatch, [503, 503, 200])
    data = asyncio.run(ai_answer._call_answer_assist("Bearer t", {"questionTitle": "x"}))
    assert data["answerMarkdown"] == "参考答案"
    assert len(calls) == 3


def test_call_answer_assist_gives_up_after_retries(monkeypatch) -> None:
    """503 持续存在时重试 AGENT_BUSY_RETRIES 次后仍失败，不再无限重试。"""
    calls = _install_fake_client(monkeypatch, [503, 503, 503])
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(ai_answer._call_answer_assist("", {}))
    assert len(calls) == 3


def test_call_answer_assist_does_not_retry_non_503(monkeypatch) -> None:
    """非 503/504（如 500 计划校验失败）不重试，直接抛出。"""
    calls = _install_fake_client(monkeypatch, [500])
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(ai_answer._call_answer_assist("", {}))
    assert len(calls) == 1


def test_call_answer_assist_retries_on_504_upstream_timeout(monkeypatch) -> None:
    """504（上游模型偶发超时）同样按退避重试，第二次成功。"""
    calls = _install_fake_client(monkeypatch, [504, 200])
    data = asyncio.run(ai_answer._call_answer_assist("Bearer t", {"questionTitle": "x"}))
    assert data["answerMarkdown"] == "参考答案"
    assert len(calls) == 2


@pytest.mark.parametrize("fails", [False, True])
def test_question_generation_releases_connection_before_agent(monkeypatch, fails) -> None:
    db = MagicMock()
    monkeypatch.setattr(ai_answer, "SessionLocal", lambda: db)
    monkeypatch.setattr(ai_answer.repository, "get_by_id", lambda *_: SimpleNamespace(
        title="标题", body="正文", course_id=3,
    ))
    monkeypatch.setattr(
        ai_answer.repository, "get_ai_answer_by_question", lambda *_: SimpleNamespace(id=8),
    )
    update = MagicMock()
    monkeypatch.setattr(ai_answer.repository, "update_ai_answer_result", update)

    async def agent(*_args):
        db.close.assert_called_once()
        if fails:
            raise RuntimeError("agent unavailable")
        return {"answerMarkdown": "回答", "sources": [], "note": ""}

    monkeypatch.setattr(ai_answer, "_call_answer_assist", agent)
    asyncio.run(generate_for_question(1, "token"))
    assert update.call_args.kwargs["status"] == ("failed" if fails else "ready")
    db.commit.assert_called_once()
    assert db.close.call_count == 2


def test_followup_releases_connection_before_agent(monkeypatch) -> None:
    db = MagicMock()
    monkeypatch.setattr(ai_answer, "SessionLocal", lambda: db)
    monkeypatch.setattr(ai_answer.repository, "get_answer_by_id", lambda *_: SimpleNamespace(
        is_ai=True, question_id=1, body="原回答",
    ))
    monkeypatch.setattr(ai_answer.repository, "get_comment_by_id", lambda *_: SimpleNamespace(
        id=9, parent_id=None, body="追问",
    ))
    monkeypatch.setattr(ai_answer.repository, "get_by_id", lambda *_: SimpleNamespace(
        title="标题", body="正文", course_id=3,
    ))
    monkeypatch.setattr(ai_answer, "ensure_ai_user", lambda _: 7)
    create = MagicMock()
    monkeypatch.setattr(ai_answer.repository, "create_comment", create)

    async def agent(*_args):
        db.close.assert_called_once()
        return {"answerMarkdown": "续答"}

    monkeypatch.setattr(ai_answer, "_call_answer_assist", agent)
    asyncio.run(generate_followup_reply(8, 9, "token"))
    assert create.call_args.kwargs["parent_id"] == 9
    db.commit.assert_called_once()
    assert db.close.call_count == 2
