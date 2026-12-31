"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

import { similarQuestions, type SimilarQuestionItem } from "@/api/agent-assist";
import { AiStarburstMark } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { BODY_MAX_LEN, TITLE_MAX_LEN } from "@/shared/constants/domain";
import { toInternalPath } from "@/shared/utils/redirect";

const DEBOUNCE_MS = 800;

interface SuggestionState {
  key: string;
  status: "pending" | "ready" | "error";
  items: SimilarQuestionItem[];
}

// 提问前相似问题建议（API-57）：输入标题后防抖检索；无命中/失败一律不渲染，绝不阻塞提问（X-02）。
export function SimilarQuestionsCard({
  questionTitle,
  questionBody,
  courseId,
  onNavigate,
}: {
  questionTitle: string;
  questionBody: string;
  courseId: number | null;
  onNavigate?: () => void;
}) {
  const [state, setState] = useState<SuggestionState | null>(null);
  const title = questionTitle.trim();
  const body = questionBody.trim().slice(0, BODY_MAX_LEN);
  const active = title.length > 0 && title.length <= TITLE_MAX_LEN;
  const queryKey = JSON.stringify([title, body, courseId]);

  useEffect(() => {
    const currentTitle = questionTitle.trim();
    const currentBody = questionBody.trim().slice(0, BODY_MAX_LEN);
    const currentKey = JSON.stringify([currentTitle, currentBody, courseId]);
    // 标题为空不请求；渲染层用 active 直接隐藏，避免在 effect 内同步 setState
    if (currentTitle.length === 0 || currentTitle.length > TITLE_MAX_LEN) return;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      // 防抖结束后才进入加载态（不在 effect 体内同步 setState）
      setState({ key: currentKey, status: "pending", items: [] });
      similarQuestions(
        {
          questionTitle: currentTitle,
          questionBody: currentBody || undefined,
          courseId: courseId ?? undefined,
        },
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted) {
            const items = Array.from(
              new Map(result.items
                .filter((item) => toInternalPath(item.url) && !/[\r\n\t]/.test(item.url))
                .map((item) => [item.questionId, item])).values(),
            );
            setState({ key: currentKey, status: "ready", items });
          }
        })
        .catch(() => {
          // Agent 不可用/超时：卡片隐藏，不提示错误、不影响发布
          if (!controller.signal.aborted) {
            setState({ key: currentKey, status: "error", items: [] });
          }
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [questionTitle, questionBody, courseId]);

  if (!active) return null;
  if (state === null || state.key !== queryKey) return null;
  if (state.status === "error") return null;
  if (state.status === "ready" && state.items.length === 0) return null;

  return (
    <SpotlightSurface
      as="section"
      aria-label="相似问题建议"
      tone="gilded"
      ornateCorners
      className="co-ai-surface co-filigree-card p-4 sm:p-5"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-brand-line/60 pb-2.5">
        <div className="flex items-center gap-2">
          <AiStarburstMark className="size-4 text-brand" />
          <h2 className="co-heading text-[15px] text-ink">可能已有答案</h2>
        </div>
        <span className="co-ribbon-shine rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-strong">
          AI 相似检索
        </span>
      </div>
      {state.status === "pending" ? (
        <p className="relative z-10 mt-2.5 flex items-center gap-2 text-[12px] text-ink-subtle">
          <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
          正在检索站内相似问题…
        </p>
      ) : null}
      {state.status === "ready" ? (
        <ul className="relative z-10 mt-3 flex flex-col gap-2.5">
          {state.items.map((item, index) => (
            <li
              key={item.questionId}
              style={{ "--co-stagger": index } as CSSProperties}
              className="co-stagger-in co-card-kinetic group rounded-lg border border-line/85 bg-canvas/90 px-3.5 py-2.5 text-[13px] shadow-card"
            >
              <Link
                href={item.url}
                className="co-focusable inline-flex min-h-9 w-full items-center justify-between gap-2 font-medium text-brand hover:text-brand-strong hover:underline"
                onClick={() => onNavigate?.()}
              >
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.title}</span>
                <ArrowRightIcon className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 ease-pop group-hover:text-brand motion-safe:group-hover:translate-x-1" />
              </Link>
              <p className="mt-0.5 text-[12px] leading-relaxed text-ink-muted">{item.reason}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </SpotlightSurface>
  );
}
