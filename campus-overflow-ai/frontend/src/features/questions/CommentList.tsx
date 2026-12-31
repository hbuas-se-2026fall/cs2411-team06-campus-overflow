"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import {
  createAnswerComment,
  createQuestionComment,
  deleteComment,
  listAnswerComments,
  listQuestionComments,
} from "@/api/comments";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Pagination,
} from "@/shared/components";
import { COMMENT_MAX_LEN } from "@/shared/constants/domain";
import type { CommentListItem } from "@/shared/types/question";
import { formatRelativeTime } from "@/shared/utils/format";
import { isAuthorOf } from "@/shared/utils/ownership";

type LoadStatus = "loading" | "ready" | "error";
const PAGE_SIZE = 20;
/** AI 回答线程（追问）里等 AI 续答的轮询间隔与上限（glm-5.3 全链路常超 3 分钟） */
const AI_REPLY_POLL_MS = 25_000;
const AI_REPLY_MAX_POLLS = 20;
const AI_AUTHOR_NAME = "AI助手";

function pageForTotal(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

export function CommentList({
  targetType,
  targetId,
  currentUsername,
  canModerate = false,
  variant = "comment",
  onPosted,
}: {
  targetType: "question" | "answer";
  targetId: number;
  currentUsername?: string | null;
  canModerate?: boolean;
  /** comment=普通评论；followup=AI 回答的评论线程（提问即追问，AI 自动续答） */
  variant?: "comment" | "followup";
  onPosted?: () => void;
}) {
  const [items, setItems] = useState<CommentListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  // 追问线程：等 AI 自动续答（回复落为二级回复），轮询到即消失
  const [waitingAiReply, setWaitingAiReply] = useState(false);
  const waitingAiReplyRef = useRef(false);
  const aiReplyPollsRef = useRef(0);
  const postedAtRef = useRef(0);
  useEffect(() => {
    waitingAiReplyRef.current = waitingAiReply;
  }, [waitingAiReply]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const params = { page, page_size: PAGE_SIZE };
        const result = targetType === "question"
          ? await listQuestionComments(targetId, params)
          : await listAnswerComments(targetId, params);
        if (cancelled) return;
        const lastPage = pageForTotal(result.total);
        if (page > lastPage) {
          setTotal(result.total);
          setPage(lastPage);
          return;
        }
        setItems(result.items);
        setTotal(result.total);
        setStatus("ready");
        // 追问线程：AI 续答（AI助手的二级回复）到达即结束等待
        if (waitingAiReplyRef.current) {
          const replied = result.items.some(
            (comment) =>
              comment.replies.some(
                (reply) =>
                  reply.author === AI_AUTHOR_NAME &&
                  new Date(reply.created_at).getTime() >= postedAtRef.current - 5_000,
              ),
          );
          if (replied) setWaitingAiReply(false);
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [targetType, targetId, page, reloadToken]);

  // 评论异步渲染后，恢复通知链接中的定位；轮询刷新不能反复抢走滚动位置。
  const lastAnchor = useRef("");
  const highlightTimerRef = useRef<number | null>(null);
  useEffect(() => {
    function revealComment() {
      const id = window.location.hash.slice(1);
      if (!/^comment-[1-9]\d*$/.test(id) || lastAnchor.current === id) return;
      const node = document.getElementById(id);
      if (node && items.some((item) => `comment-${item.id}` === id
        || item.replies.some((reply) => `comment-${reply.id}` === id))) {
        node.scrollIntoView?.({ behavior: "smooth", block: "center" });
        node.classList.add("ring-2", "ring-brand");
        if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = window.setTimeout(() => {
          node.classList.remove("ring-2", "ring-brand");
          highlightTimerRef.current = null;
        }, 1600);
        lastAnchor.current = id;
      }
    }
    function onHashChange() {
      lastAnchor.current = "";
      revealComment();
    }
    revealComment();
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    };
  }, [items]);

  // 追问线程：等待 AI 续答期间自动刷新，超时放弃等待（可手动刷新）
  useEffect(() => {
    if (!waitingAiReply) return;
    if (aiReplyPollsRef.current >= AI_REPLY_MAX_POLLS) {
      setWaitingAiReply(false);
      return;
    }
    const timer = setTimeout(() => {
      aiReplyPollsRef.current += 1;
      setReloadToken((token) => token + 1);
    }, AI_REPLY_POLL_MS);
    return () => clearTimeout(timer);
  }, [waitingAiReply, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  async function submitComment(text: string, parentId?: number) {
    if (!text.trim()) {
      setError("评论内容不能为空");
      return;
    }
    setPending(true);
    setError(null);
    let createdAt: string | null = null;
    try {
      if (targetType === "question") {
        createdAt = (await createQuestionComment(targetId, {
          body: text.trim(),
          ...(parentId ? { parent_id: parentId } : {}),
        })).created_at;
      } else {
        createdAt = (await createAnswerComment(targetId, {
          body: text.trim(),
          ...(parentId ? { parent_id: parentId } : {}),
        })).created_at;
      }
      if (parentId) {
        setReplyBody("");
        setReplyTo(null);
        reload();
      } else {
        setBody("");
        const createdPage = pageForTotal(total + 1);
        if (page === createdPage) reload();
        else setPage(createdPage);
      }
      if (variant === "followup") {
        // 提问即追问：等 AI 自动续答；以服务端创建时间判断后续回复是否属于本轮
        postedAtRef.current = createdAt ? new Date(createdAt).getTime() : 0;
        aiReplyPollsRef.current = 0;
        waitingAiReplyRef.current = true;
        setWaitingAiReply(true);
      }
      onPosted?.();
    } catch (caught) {
      // 400 空内容 / 400 父评论不合法（回复的回复）/ 403 封禁
      setError(caught instanceof ApiError ? caught.message : "提交失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    if (deleteTarget === null) return;
    setPending(true);
    setError(null);
    try {
      await deleteComment(deleteTarget);
      setDeleteTarget(null);
      reload();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "删除失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-label={variant === "followup" ? "AI 回答追问" : targetType === "question" ? "问题评论" : "回答评论"}
      className="flex flex-col gap-3"
    >
      <h2 className="co-heading text-[20px] text-ink">{total} 条{variant === "followup" ? "追问" : "评论"}</h2>

      {status === "loading" ? <LoadingSkeleton variant="list" count={2} /> : null}
      {status === "error" ? (
        <ErrorState message="评论加载失败，请稍后重试。" onRetry={reload} />
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <EmptyState
          title={variant === "followup" ? "还没有追问" : "还没有评论"}
          description={variant === "followup" ? "继续向 AI 提出你的问题，AI 会基于站内资料续答。" : "补充你的疑问或补充说明，帮后来的人看懂。"}
        />
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {items.map((comment) => (
            <li key={comment.id} id={`comment-${comment.id}`} className="scroll-mt-24 target:ring-2 target:ring-brand rounded-[14px] border border-line bg-white shadow-card p-4">
              <CommentBody
                author={comment.author}
                body={comment.body}
                createdAt={comment.created_at}
                canDelete={canModerate || isAuthorOf(currentUsername, comment.author)}
                onDelete={() => setDeleteTarget(comment.id)}
                onReply={() => {
                  setReplyTo(replyTo === comment.id ? null : comment.id);
                  setReplyBody("");
                }}
              />

              {comment.replies.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2 border-l border-line pl-4">
                  {comment.replies.map((reply) => (
                    <li key={reply.id} id={`comment-${reply.id}`} className="scroll-mt-24 target:ring-2 target:ring-brand">
                      <CommentBody
                        author={reply.author}
                        body={reply.body}
                        createdAt={reply.created_at}
                        canDelete={canModerate || isAuthorOf(currentUsername, reply.author)}
                        onDelete={() => setDeleteTarget(reply.id)}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}

              {replyTo === comment.id ? (
                <form
                  className="mt-3 flex flex-col gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitComment(replyBody, comment.id);
                  }}
                >
                  <textarea
                    value={replyBody}
                    onChange={(event) => setReplyBody(event.target.value)}
                    rows={2}
                    maxLength={COMMENT_MAX_LEN}
                    placeholder={`回复 ${comment.author}`}
                    aria-label={`回复 ${comment.author}`}
                    className="co-focusable w-full resize-y rounded-[8px] border border-line bg-white shadow-card px-3 py-2 text-[13px] text-ink transition-colors duration-150 ease-standard placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="co-focusable cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] text-ink-muted hover:bg-panel"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      disabled={pending}
                      className="co-focusable cursor-pointer rounded-[8px] border border-line bg-brand px-3 py-1.5 text-[13px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-brand-strong active:translate-y-0.5 active:shadow-none disabled:bg-panel disabled:text-ink-subtle disabled:shadow-none"
                    >
                      发布回复
                    </button>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {status === "ready" && total > PAGE_SIZE ? (
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
      ) : null}

      {error ? (
        <p role="alert" className="rounded-[8px] border border-danger bg-danger-soft px-3 py-2 text-[13px] text-danger-ink">
          {error}
        </p>
      ) : null}

      <form
        className="flex flex-col gap-2 rounded-[14px] border border-line bg-white shadow-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submitComment(body);
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="co-heading text-[15px] text-ink">{variant === "followup" ? "写追问" : "写评论"}</span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={3}
            maxLength={COMMENT_MAX_LEN}
            placeholder={variant === "followup" ? "继续向 AI 提问，AI 会基于站内资料续答（最多 1000 字）" : "补充说明，或询问细节（最多 1000 字）"}
            className="co-focusable w-full resize-y rounded-[8px] border border-line bg-white shadow-card px-3 py-2 text-[13px] leading-relaxed text-ink transition-colors duration-150 ease-standard placeholder:text-ink-subtle hover:border-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        {waitingAiReply ? (
          <p role="status" className="text-[12px] text-brand-strong">AI 正在根据站内资料续答，请稍候…</p>
        ) : null}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending}
            className="co-focusable cursor-pointer rounded-[8px] border border-line bg-brand px-4 py-2 text-[14px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-brand-strong active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:border-line disabled:bg-panel disabled:text-ink-subtle disabled:shadow-none"
          >
            {pending ? "提交中…" : variant === "followup" ? "发出追问" : "发表评论"}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={deleteTarget !== null}
        busy={pending}
        title="确认删除这条评论？"
        description="删除后普通用户不可见；若删除的是顶级评论，其下的回复会一并隐藏。"
        confirmLabel="确认删除"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  );
}

function CommentBody({
  author,
  body,
  createdAt,
  canDelete,
  onDelete,
  onReply,
}: {
  author: string;
  body: string;
  createdAt: string;
  canDelete: boolean;
  onDelete: () => void;
  onReply?: () => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
        <span className="text-ink-muted">{author}</span>
        <span aria-hidden="true">·</span>
        <span>{formatRelativeTime(createdAt)}</span>
        {onReply ? (
          <button
            type="button"
            onClick={onReply}
            className="co-focusable cursor-pointer text-[12px] text-ink-muted hover:text-brand"
          >
            回复
          </button>
        ) : null}
        {canDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="co-focusable cursor-pointer text-[12px] text-ink-muted hover:text-danger"
          >
            删除
          </button>
        ) : null}
      </div>
      <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{body}</p>
    </div>
  );
}
