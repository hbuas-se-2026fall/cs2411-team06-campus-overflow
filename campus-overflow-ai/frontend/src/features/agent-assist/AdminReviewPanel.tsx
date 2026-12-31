"use client";

import type { CSSProperties } from "react";

import { RISK_LABELS, TARGET_LABELS } from "@/features/agent-assist/moderationLabels";
import { fetchModerationCases } from "@/api/governance";
import { EmptyState, ErrorState, LoadingSkeleton } from "@/shared/components";
import { AiStarburstMark } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { ModerationCaseListItem } from "@/shared/types/governance";

const RISK_TONE: Record<string, string> = {
  high: "border-danger-line bg-danger-soft text-danger-ink",
  medium: "border-warning/30 bg-warning-soft text-warning-ink",
  low: "border-line bg-panel text-ink-subtle",
};

export function reviewCasePrompt(item: ModerationCaseListItem): string {
  const target = TARGET_LABELS[item.target_type] ?? item.target_type;
  return `请分析审核工单 #${item.id}（${target} #${item.target_id}，风险 ${item.risk_level}）：${item.reason}。请给出处置建议、依据和风险；不要直接执行。`;
}

export function AdminReviewPanel({
  onUseCase,
}: {
  onUseCase: (prompt: string) => void;
}) {
  const state = useAsyncData(
    () => fetchModerationCases({ status: "pending", page: 1, page_size: 8 }),
    [],
  );
  const items = state.data?.items ?? [];

  return (
    <SpotlightSurface
      as="section"
      aria-labelledby="admin-review-title"
      tone="gilded"
      ornateCorners
      className="co-ai-surface co-filigree-card flex flex-col gap-3 p-4"
    >
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-brand-line/60 pb-2.5">
        <div className="flex items-center gap-2">
          <AiStarburstMark className="size-4 text-brand" />
          <h2 id="admin-review-title" className="co-heading text-[15px] text-ink">待审核工单</h2>
        </div>
        {state.data ? (
          <span className="co-ribbon-shine inline-flex items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-strong">
            {state.data.total > 0 ? (
              <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
            ) : null}
            {state.data.total} 条
          </span>
        ) : null}
      </div>
      <p className="relative z-10 text-[12px] leading-relaxed text-ink-subtle">
        拖入对话区或交给 AI 分析只会预填请求，不会执行处置。
      </p>
      {state.isLoading ? <LoadingSkeleton variant="list" count={2} /> : null}
      {state.error !== null ? (
        <ErrorState message="待审核工单加载失败" onRetry={state.reload} />
      ) : null}
      {!state.isLoading && state.error === null && items.length === 0 ? (
        <EmptyState embedded title="暂无待审核工单" description="新工单会出现在这里。" />
      ) : null}
      {!state.isLoading && state.error === null && items.length > 0 ? (
        <ul className="relative z-10 flex max-h-[58vh] flex-col gap-2.5 overflow-y-auto pr-0.5">
          {items.map((item, index) => {
            const prompt = reviewCasePrompt(item);
            return (
              <li
                key={item.id}
                data-review-case-id={item.id}
                draggable
                style={{ "--co-stagger": index } as CSSProperties}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "copy";
                  event.dataTransfer.setData("text/plain", prompt);
                }}
                className="co-stagger-in co-card-kinetic group cursor-grab rounded-lg border border-line/90 bg-canvas/90 p-3 shadow-card active:cursor-grabbing"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink">
                    审核工单 #{item.id} · {TARGET_LABELS[item.target_type] ?? item.target_type} #{item.target_id}
                  </p>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                      RISK_TONE[item.risk_level] ?? RISK_TONE.low
                    }`}
                  >
                    风险 {RISK_LABELS[item.risk_level] ?? item.risk_level}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-3 text-[12px] leading-relaxed text-ink-muted">{item.reason}</p>
                <button
                  type="button"
                  className="co-focusable mt-2.5 inline-flex cursor-pointer items-center gap-1 text-[12px] font-medium text-brand hover:text-brand-strong hover:underline"
                  onClick={() => onUseCase(prompt)}
                >
                  交给 AI 分析
                  <ArrowRightIcon className="size-3.5 transition-transform duration-200 ease-pop motion-safe:group-hover:translate-x-1" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </SpotlightSurface>
  );
}
