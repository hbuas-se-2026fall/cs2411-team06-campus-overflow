"use client";

// 运行步骤清单（治理助手 / 教学助手共用）：像待办一样逐条向下展开。
// 数据全部来自 Agent 的 step 事件——每一步是本次任务真实的规划与工具调用，
// 不再是页面里写死的固定说明文案。
import type { CSSProperties } from "react";

import { RUN_STEP_STATUS_LABEL, stepSummary, type RunStep, type RunStepStatus } from "@/features/agent-chat/run-steps";
import { AiStarburstMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

const ICONS: Record<RunStepStatus, string> = { pending: "○", running: "●", done: "✓", failed: "✕" };
const ICON_CLASS: Record<RunStepStatus, string> = {
  pending: "text-ink-subtle",
  running: "text-brand",
  done: "text-success",
  failed: "text-danger-ink",
};

export function RunStepList({
  steps,
  sending,
  idleHint,
}: {
  steps: readonly RunStep[];
  sending: boolean;
  idleHint?: string;
}) {
  const hasRunning = sending || steps.some((step) => step.status === "running");
  const summary = steps.length > 0 ? stepSummary(steps) : sending ? "准备中" : "待命";
  return (
    <SpotlightSurface
      as="section"
      aria-label="运行步骤"
      tone={hasRunning ? "gilded" : "paper"}
      ornateCorners
      className="overflow-hidden co-surface co-ornate-frame tabular-nums"
    >
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-line bg-panel/85 px-5 py-2.5">
        <div className="flex items-center gap-2">
          {hasRunning ? (
            <span aria-hidden="true" className="co-pulse-ring size-2 rounded-full bg-brand text-brand" />
          ) : (
            <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-line" />
          )}
          <h3 className="co-heading text-[13px] text-ink">运行步骤</h3>
        </div>
        <span
          className={`truncate rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
            hasRunning ? "bg-brand-soft text-brand-strong" : "bg-canvas/80 text-ink-muted"
          }`}
          role="status"
        >
          {summary}
        </span>
      </div>
      <ol className="relative z-10 flex max-h-[176px] flex-col gap-2 overflow-y-auto px-5 py-3">
        {steps.length > 0 ? (
          <span
            aria-hidden="true"
            className="co-timeline-track pointer-events-none absolute bottom-3 left-[21px] top-3 w-0.5 rounded-full bg-line/90"
          />
        ) : null}
        {steps.length === 0 ? (
          <li className="text-[12px] leading-relaxed text-ink-subtle">
            {idleHint ?? "发出问题后，这里会按这次任务的实际步骤逐条展开。"}
          </li>
        ) : steps.map((step, index) => (
          <li
            key={step.id}
            style={{ "--co-stagger": index } as CSSProperties}
            className="co-stagger-in relative flex items-start gap-2.5 text-[12px]"
          >
            <span
              aria-hidden="true"
              className={`relative z-10 mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-canvas ring-2 ${
                step.status === "running"
                  ? "co-pulse-ring ring-brand-soft text-brand"
                  : step.status === "done"
                    ? "ring-success-soft text-success"
                    : step.status === "failed"
                      ? "ring-danger-soft text-danger-ink"
                      : "ring-panel text-ink-subtle"
              }`}
            >
              {step.status === "running" ? (
                <AiStarburstMark className="size-3.5 text-brand" />
              ) : (
                <span className={`text-[10px] leading-none font-bold ${ICON_CLASS[step.status]}`}>
                  {ICONS[step.status]}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className={step.status === "pending" ? "text-ink-muted" : "font-medium text-ink"}>
                {step.label ?? step.id}
              </span>
              {step.detail ? (
                <span className="ml-2 rounded bg-panel px-1.5 py-0.5 font-mono text-[10.5px] text-ink-subtle">
                  {step.detail}
                </span>
              ) : null}
            </span>
            <span
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] ${
                step.status === "running"
                  ? "bg-brand-soft font-medium text-brand-strong"
                  : step.status === "failed"
                    ? "bg-danger-soft text-danger-ink"
                    : "text-ink-subtle"
              }`}
            >
              {RUN_STEP_STATUS_LABEL[step.status]}
            </span>
          </li>
        ))}
      </ol>
    </SpotlightSurface>
  );
}
