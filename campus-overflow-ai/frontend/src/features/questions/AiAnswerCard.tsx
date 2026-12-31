"use client";

// AI 回答卡片（需求语义：提问即自动 RAG 生成，固定在回答框上方，独立卡片仅供参考）。
// 默认收起可展开查看完整回答与引用来源；「追问」按钮展开评论线程——
// 该线程里的提问即追问，AI 会自动续答（回复落为二级回复）。
// 不计入回答数、不可投票；生成完成后提问者可采纳为解决方案（问题状态迁移为已解决）。
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { ApiError } from "@/api/client";
import { fetchAiAnswer, retryAiAnswer, streamAiAnswerProgress, type AiAnswerView } from "@/api/ai-answer";
import { Button, MarkdownBody } from "@/shared/components";
import {
  AiStarburstMark,
  OrnateRuleDivider,
  ScholarSealMark,
} from "@/shared/components/EditorialArt";
import {
  ArrowRightIcon,
  BookOpenIcon,
  CopyIcon,
  MessageSquareIcon,
  RefreshIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLGildedBackdrop } from "@/shared/components/WebGLScenes";
import { toInternalPath } from "@/shared/utils/redirect";

import { CommentList } from "./CommentList";

type LoadStatus = "loading" | "ready" | "paused" | "error" | "none";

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

// 引用来源只允许站内路径或 http(s) 外链，拦截 javascript: 与 /\evil.com
function toSafeSourceHref(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  const internal = toInternalPath(trimmed);
  if (internal) return internal;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return trimmed;
  } catch {
    return null;
  }
  return null;
}

export function AiAnswerCard({
  questionId,
  canAccept = false,
  canRetry = false,
  acceptedAnswerId = null,
  onAccept,
  currentUsername,
  canModerate = false,
}: {
  questionId: number;
  /** 提问者且问题尚未采纳任何回答时可见采纳按钮 */
  canAccept?: boolean;
  canRetry?: boolean;
  /** 问题当前被采纳回答的 id；与 AI 回答 id 相等即 AI 回答已被采纳 */
  acceptedAnswerId?: number | null;
  onAccept?: (answerId: number) => Promise<void> | void;
  currentUsername?: string | null;
  canModerate?: boolean;
}) {
  const [view, setView] = useState<AiAnswerView | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [expanded, setExpanded] = useState(false);
  const [threadOpen, setThreadOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [copyHint, setCopyHint] = useState<string | null>(null);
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
  const generatingNow = !retrying && status === "ready" && view?.status === "generating";
  useEffect(() => {
    if (!generatingNow) return;
    const controller = new AbortController();
    void streamAiAnswerProgress(questionId, {
      signal: controller.signal,
      onEvent: (event) => {
        if (controller.signal.aborted) return;
        // 生成结束（ready/failed）时拉一次最终结果，正文以落库为准
        if (event.status !== "generating") {
          void load();
          return;
        }
        setProgress({ stage: event.stage, elapsed: event.elapsed_s });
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
      const pending = result.view?.status === "generating";
      if (pending && pollsRef.current >= MAX_POLLS) {
        setStatus("paused");
        return;
      }
      setStatus(result.status);
      if (pending) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    }
    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status, view?.status, questionId, retrying]);

  function refreshStatus() {
    pollsRef.current = 0;
    setProgress(null);
    setStatus("loading");
    void load();
  }

  async function handleRetry() {
    setRetrying(true);
    setRetryError("");
    try {
      await retryAiAnswer(questionId);
      pollsRef.current = 0;
      setProgress(null);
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
      setCopyHint("已复制到剪贴板");
    } catch {
      setCopyHint("复制失败，请手动选中文本复制");
    }
  }

  async function handleAccept() {
    if (!view || accepting) return;
    setAccepting(true);
    try {
      await onAccept?.(view.answer_id);
    } finally {
      setAccepting(false);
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
      <RefreshIcon className="size-3.5" />
      {retrying ? "提交中…" : "重新生成"}
    </Button>
  ) : null;

  return (
    <SpotlightSurface
      as="section"
      tone="gilded"
      filigree
      aria-label="AI 回答"
      className="co-ai-surface group relative overflow-hidden p-5 sm:p-6"
    >
      <WebGLGildedBackdrop tone="gilded" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 z-0 size-44 rounded-full bg-pop-orange/14 blur-2xl"
      />
      <div className="relative z-[1] flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="relative inline-flex size-9 items-center justify-center rounded-[11px] border border-brand-line bg-gradient-to-br from-brand-soft via-highlight-soft to-pop-orange-soft text-brand shadow-card">
              <AiStarburstMark className="size-5" />
              {generating ? (
                <span
                  aria-hidden="true"
                  className="co-pulse-ring absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-pop-orange text-pop-orange"
                />
              ) : null}
            </span>
            <h2 className="co-heading text-[20px] text-ink">AI 回答</h2>
            <span className="co-ribbon-shine rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-strong shadow-xs">
              AI 辅助参考
            </span>
            {isAccepted ? (
              <span className="rounded-full border border-success bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-ink">
                已采纳为解决方案
              </span>
            ) : null}
            <span className="text-[12px] text-ink-muted">提问后自动生成 · 不计入回答数</span>
          </div>
          {isAccepted ? (
            <ScholarSealMark tone="success" label="采" className="size-9 shrink-0" />
          ) : null}
        </div>

        {status === "loading" ? (
          <div className="flex items-center gap-2.5 text-[13px] text-ink-muted">
            <span
              aria-hidden="true"
              className="co-pulse-ring inline-block size-2 rounded-full bg-brand text-brand"
            />
            <p>正在加载 AI 回答…</p>
          </div>
        ) : null}

        {status === "error" ? (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] text-ink-muted">AI 回答加载失败，不影响正常回答。</p>
            <div>
              <Button variant="ghost" size="sm" onClick={refreshStatus}>重试</Button>
            </div>
          </div>
        ) : null}

        {status === "paused" ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="status" className="text-[13px] text-ink-muted">暂未收到生成结果，已暂停自动刷新。</p>
            <Button variant="ghost" size="sm" onClick={refreshStatus}>刷新状态</Button>
          </div>
        ) : null}

        {generating ? (
          <div className="relative overflow-hidden rounded-[10px] border border-brand-line/80 bg-canvas/90 px-3.5 py-2.5 shadow-xs">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="co-pulse-ring inline-block size-2.5 shrink-0 rounded-full bg-pop-orange text-pop-orange"
              />
              <p className="text-[13px] font-medium text-ink-muted" aria-live="polite">
                {progress
                  ? `${progress.stage}…（已用时 ${progress.elapsed} 秒）`
                  : "AI 正在根据站内资料生成回答，可稍后展开查看…"}
              </p>
            </div>
            <span
              aria-hidden="true"
              className="co-sandbox-busy pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
            />
          </div>
        ) : null}

        {retryError ? <p role="alert" className="text-sm text-danger">{retryError}</p> : null}
        {failed ? (
          <div className="flex flex-col gap-2">
            <p role="status" className="text-[13px] text-ink-muted">
              {retryButton ? view?.note || "AI 回答生成失败，请重试。"
                : "AI 回答生成失败，可由提问者、教师或管理员重新生成。"}
            </p>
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
              <div className="flex flex-col gap-2.5 pt-1">
                <OrnateRuleDivider />
                <h3 className="inline-flex items-center gap-1.5 text-[12px] font-bold text-ink-muted">
                  <span aria-hidden="true" className="size-1.5 rotate-45 bg-brand" />
                  引用来源
                </h3>
                <ul className="flex flex-col gap-2 text-[12px] text-ink-muted">
                  {view.sources.map((source, index) => {
                    const href = source.url ? toSafeSourceHref(source.url) : null;
                    const body = (
                      <>
                        <span
                          aria-hidden="true"
                          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-brand-line/70 bg-brand-soft/80 font-mono text-[10px] font-semibold tabular-nums text-brand-strong"
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <BookOpenIcon className="size-3.5 shrink-0 text-brand" />
                        <span className="min-w-0 flex-1">{source.title}</span>
                        {href ? (
                          <ArrowRightIcon className="size-3.5 shrink-0 text-ink-subtle transition-transform duration-200 ease-pop group-hover/source:translate-x-1 group-hover/source:text-brand" />
                        ) : null}
                      </>
                    );
                    return (
                      <li
                        key={`${source.kind}-${source.id ?? source.chunkId ?? index}`}
                        className="co-stagger-in"
                        style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
                      >
                        {href ? (
                          <a
                            href={href}
                            className="co-focusable group/source flex items-center gap-2 rounded-lg border border-line bg-canvas/95 px-3 py-2 text-brand shadow-xs transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:bg-highlight-soft/80 hover:text-brand-strong hover:shadow-card"
                          >
                            {body}
                          </a>
                        ) : (
                          <span className="flex items-center gap-2 rounded-lg border border-line bg-canvas/90 px-3 py-2">
                            {body}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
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
                <MessageSquareIcon className="size-3.5" />
                {threadOpen ? "收起追问" : "追问"}
              </Button>
              {hasBody ? (
                <Button variant="ghost" size="sm" onClick={() => void handleCopy()}>
                  <CopyIcon className="size-3.5" />
                  复制
                </Button>
              ) : null}
              {canAcceptNow && view !== null ? (
                <Button
                  size="sm"
                  disabled={accepting || retrying}
                  aria-label="采纳 AI 回答为解决方案"
                  onClick={() => void handleAccept()}
                >
                  {accepting ? "采纳中…" : "采纳为解决方案"}
                </Button>
              ) : null}
              {retryButton}
            </div>
            {copyHint ? (
              <p role="status" className="text-[12px] text-ink-muted">{copyHint}</p>
            ) : null}

            {threadOpen ? (
              <CommentList
                targetType="answer"
                targetId={view.answer_id}
                variant="followup"
                currentUsername={currentUsername}
                canModerate={canModerate}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </SpotlightSurface>
  );
}
