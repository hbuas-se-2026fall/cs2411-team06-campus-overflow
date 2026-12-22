"use client";

// AI 回答卡片（需求语义：提问即自动 RAG 生成，固定在回答框上方，独立卡片仅供参考）。
// 默认收起可展开查看完整回答与引用来源；「追问」按钮展开评论线程——
// 该线程里的提问即追问，AI 会自动续答（回复落为二级回复）。
// 不计入回答数、不可投票；生成完成后提问者可采纳为解决方案（问题状态迁移为已解决）。
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { fetchAiAnswer, retryAiAnswer, streamAiAnswerProgress, type AiAnswerView } from "@/api/ai-answer";
import { Button, MarkdownBody } from "@/shared/components";

import { CommentList } from "./CommentList";

type LoadStatus = "loading" | "ready" | "error" | "none";

const POLL_INTERVAL_MS = 10_000;
const MAX_POLLS = 48; // generating 轮询上限约 8 分钟（glm-5.3 全链路常超 3 分钟）

// 纯读取：不触碰组件状态，供挂载 effect 与交互回调复用，避免 effect 内同步 setState
async function readAiAnswer(
  questionId: number,
): Promise<{ view: AiAnswerView | null; status: LoadStatus }> {
  try {
    return { view: await fetchAiAnswer(questionId), status: "ready" };
  } catch (caught) {
    // 404：问题已删除/不可见时隐藏卡片（历史问题首次访问后端会懒生成占位）
    if (caught instanceof ApiError && caught.code === 404) {
      return { view: null, status: "none" };
    }
    return { view: null, status: "error" };
  }
}

export function AiAnswerCard({
  questionId,
  canAccept = false,
  canRetry = false,
  acceptedAnswerId = null,
  onAccept,
}: {
  questionId: number;
  /** 提问者且问题尚未采纳任何回答时可见采纳按钮 */
  canAccept?: boolean;
  canRetry?: boolean;
  /** 问题当前被采纳回答的 id；与 AI 回答 id 相等即 AI 回答已被采纳 */
  acceptedAnswerId?: number | null;
  onAccept?: (answerId: number) => void;
}) {
  const [view, setView] = useState<AiAnswerView | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [expanded, setExpanded] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; elapsed: number } | null>(null);
  const pollsRef = useRef(0);

  const load = useCallback(async () => {
    const result = await readAiAnswer(questionId);
    setView(result.view);
    setStatus(result.status);
    return result.view;
  }, [questionId]);

  useEffect(() => {
    pollsRef.current = 0;
    let active = true;
    void readAiAnswer(questionId).then((result) => {
      if (!active) return;
      setView(result.view);
      setStatus(result.status);
    });
    return () => {
      active = false;
    };
  }, [questionId]);

  // 生成中订阅进度流：把「正在检索 / 正在组织答案」实时显示出来，轮询只作兜底。
  // 不在这里清空 progress：渲染处已由 generating 把关，非生成态不会展示旧进度。
  const generatingNow = status === "ready" && view?.status === "generating";
  useEffect(() => {
    if (!generatingNow) return;
    const controller = new AbortController();
    void streamAiAnswerProgress(questionId, {
      signal: controller.signal,
      onEvent: (event) => {
        setProgress({ stage: event.stage, elapsed: event.elapsed_s });
        // 生成结束（ready/failed）时拉一次最终结果，正文以落库为准
        if (event.status !== "generating") void load();
      },
    }).catch(() => {
      // 流被代理缓冲或网络中断时不额外提示：原有轮询会在 10s 内补齐状态
    });
    return () => controller.abort();
  }, [generatingNow, questionId, load]);

  // 生成中轮询；成功/失败即停
  useEffect(() => {
    if (retrying || status !== "ready" || view?.status !== "generating") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      pollsRef.current += 1;
      const result = await readAiAnswer(questionId);
      if (!active) return;
      setView(result.view);
      setStatus(result.status);
      if (result.view?.status === "generating" && pollsRef.current < MAX_POLLS) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    }
    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status, view?.status, questionId, retrying]);

  async function handleRetry() {
    setRetrying(true);
    setRetryError("");
    try {
      await retryAiAnswer(questionId);
      pollsRef.current = 0;
      setView((current) => (current ? { ...current, status: "generating" } : current));
      await load();
    } catch (error) {
      setRetryError(error instanceof ApiError && error.message
        ? error.message : "重新生成失败，请稍后重试。");
    } finally {
      setRetrying(false);
    }
  }

  async function handleCopy() {
    if (!view?.body) return;
    try {
      await navigator.clipboard.writeText(view.body);
    } catch {
      // 剪贴板不可用时静默（用户仍可手动选中复制）
    }
  }

  if (status === "none") return null;

  const generating = status === "ready" && view?.status === "generating";
  const failed = status === "ready" && view?.status === "failed";
  const answerReady = status === "ready" && view !== null && view.status === "ready";
  const isAccepted = answerReady && view !== null && view.answer_id === acceptedAnswerId;
  const hasBody = answerReady && Boolean(view?.body.trim());
  const canAcceptNow = hasBody && canAccept && !isAccepted && onAccept !== undefined;
  const retryButton = canRetry && view?.answer_id !== acceptedAnswerId ? (
    <Button variant="ghost" size="sm" disabled={retrying} onClick={() => void handleRetry()}>
      {retrying ? "提交中…" : "重新生成"}
    </Button>
  ) : null;

  return (
    <section
      aria-label="AI 回答"
      className="relative flex flex-col gap-3 overflow-hidden rounded-[12px] border-[3px] border-ink bg-highlight-soft p-5 shadow-[8px_8px_0_var(--color-brand)] sm:p-6"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2.5 border-r-2 border-ink bg-brand" />
      <div className="flex flex-wrap items-center gap-2 pl-2">
        <h2 className="font-display text-[20px] font-black tracking-[-0.02em] text-ink">AI 回答</h2>
        <span className="rounded-full border-2 border-ink bg-ink px-2.5 py-0.5 text-[11px] font-bold text-highlight">
          AI 辅助参考
        </span>
        {isAccepted ? (
          <span className="rounded-full border-2 border-success bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-ink">
            已采纳为解决方案
          </span>
        ) : null}
        <span className="text-[12px] text-ink-muted">提问后自动生成 · 不计入回答数</span>
      </div>

      {status === "loading" ? (
        <p className="text-[13px] text-ink-muted">正在加载 AI 回答…</p>
      ) : null}

      {status === "error" ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-ink-muted">AI 回答加载失败，不影响正常回答。</p>
          <div>
            <Button variant="ghost" size="sm" onClick={() => void load()}>重试</Button>
          </div>
        </div>
      ) : null}

      {generating ? (
        <p className="text-[13px] text-ink-muted" aria-live="polite">
          {progress
            ? `${progress.stage}…（已用时 ${progress.elapsed} 秒）`
            : "AI 正在根据站内资料生成回答，可稍后展开查看…"}
        </p>
      ) : null}

      {retryError ? <p role="alert" className="text-sm text-danger">{retryError}</p> : null}
      {failed ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-ink-muted">{view?.note || "AI 回答生成失败，请重试。"}</p>
          {retryButton ? <div>{retryButton}</div> : null}
        </div>
      ) : null}

      {status === "ready" && view?.status === "ready" ? (
        <>
          {view.note ? <p className="text-[12px] text-ink-subtle">{view.note}</p> : null}
          {!hasBody ? null : expanded ? (
            <MarkdownBody content={view.body} />
          ) : (
            // 折叠态也用渲染后的富文本：直接输出原文会把 **加粗** 之类的记号露给用户
            <MarkdownBody content={view.body} className="line-clamp-3 overflow-hidden" />
          )}

          {expanded && view.sources.length > 0 ? (
            <div className="flex flex-col gap-1">
              <h3 className="text-[12px] font-bold text-ink-muted">引用来源</h3>
              <ul className="flex flex-col gap-1 text-[12px] text-ink-muted">
                {view.sources.map((source, index) => (
                  <li key={`${source.kind}-${source.id ?? source.chunkId ?? index}`}>
                    {source.url ? (
                      <a href={source.url} className="co-focusable text-brand hover:text-brand-strong">
                        {source.title}
                      </a>
                    ) : (
                      <span>{source.title}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {hasBody || view.sources.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setExpanded((value) => !value)}>
              {expanded ? "收起" : "展开查看"}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={threadOpen}
              onClick={() => setThreadOpen((value) => !value)}
            >
              {threadOpen ? "收起追问" : "追问"}
            </Button>
            {hasBody ? <Button variant="ghost" size="sm" onClick={() => void handleCopy()}>复制</Button> : null}
            {canAcceptNow && view !== null ? (
              <Button
                size="sm"
                disabled={accepting || retrying}
                aria-label="采纳 AI 回答为解决方案"
                onClick={() => {
                  setAccepting(true);
                  try {
                    onAccept?.(view.answer_id);
                  } finally {
                    setAccepting(false);
                  }
                }}
              >
                {accepting ? "采纳中…" : "采纳为解决方案"}
              </Button>
            ) : null}
            {retryButton}
          </div>

          {threadOpen ? (
            <CommentList
              targetType="answer"
              targetId={view.answer_id}
              variant="followup"
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}
