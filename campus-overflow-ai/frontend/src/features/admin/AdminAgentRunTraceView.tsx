"use client";

// 智能助手运行调用链详情（T-16-B，US-18）：运行信息 + 计划/步骤事件 + 工具调用 +
// 关联工单四段聚合；trace id 全程可追溯，失败原因醒目呈现。
import Link from "next/link";
import type { CSSProperties } from "react";

import { CASE_STATUS_LABELS } from "@/features/agent-assist/moderationLabels";
import { fetchAgentRunTrace } from "@/api/agent-runs";
import {
  ErrorState,
  LoadingSkeleton,
} from "@/shared/components";
import { AiStarburstMark, ObservatoryOrbArt, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

import { AdminRunControlPanel } from "./AdminRunControlPanel";
import {
  AGENT_EVENT_LABELS,
  AGENT_STATUS_LABELS,
  AGENT_TASK_TYPE_LABELS,
} from "./agentLabels";

export function AdminAgentRunTraceView({ agentRunId }: { agentRunId: string }) {
  const state = useAsyncData(() => fetchAgentRunTrace(agentRunId), [agentRunId]);

  if (state.isLoading) return <LoadingSkeleton variant="detail" count={4} />;
  if (state.error !== null || !state.data) {
    return <ErrorState message={state.error ?? "运行不存在"} onRetry={state.reload} />;
  }

  const { run, events, tool_calls: toolCalls, related_cases: relatedCases } = state.data;
  const isRunning = run.status === "running";

  return (
    <div className="flex min-w-0 flex-col gap-4 tabular-nums [overflow-wrap:anywhere]">
      <nav className="flex min-w-0 flex-wrap items-center gap-2 font-mono text-[12px] text-ink-subtle" aria-label="面包屑">
        <Link href="/admin?panel=runs" className="co-focusable shrink-0 font-semibold text-ink-muted hover:text-brand">
          运行记录
        </Link>
        <span aria-hidden="true" className="shrink-0 text-brand">/</span>
        <span className="min-w-0 break-all font-mono">{run.agent_run_id}</span>
      </nav>

      <SpotlightSurface
        tone="gilded"
        filigree
        className="co-ai-surface co-filigree-card group flex flex-col gap-3 p-5 sm:p-6"
      >
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="co-heading flex flex-wrap items-center gap-2.5 text-[22px] text-ink">
                <AiStarburstMark className="size-4.5 text-brand" />
                <span>{AGENT_TASK_TYPE_LABELS[run.task_type] ?? run.task_type}</span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${
                    run.status === "failed"
                      ? "border-danger-line bg-danger-soft text-danger-ink"
                      : isRunning
                        ? "border-brand-line bg-brand-soft text-brand-strong"
                        : "border-success/30 bg-success-soft text-success-ink"
                  }`}
                >
                  {isRunning ? (
                    <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
                  ) : null}
                  {AGENT_STATUS_LABELS[run.status] ?? run.status}
                </span>
              </h2>
              <span className="min-w-0 break-all rounded-md border border-slate-accent/20 bg-slate-soft px-2.5 py-1 font-mono text-[11.5px] text-slate-ink">
                追踪号：{run.trace_id}
              </span>
            </div>
            <p className="text-[13px] text-ink-muted">
              {run.user_id ? `归属：用户 #${run.user_id}` : "归属：系统运行"} ·
              开始 {new Date(run.created_at).toLocaleString("zh-CN")}
            </p>
          </div>
          <ObservatoryOrbArt active={isRunning} className="size-16 shrink-0" />
        </div>
        {run.error_summary ? (
          <div className="relative z-10 rounded-lg border border-danger-line bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-ink">
            失败原因：{run.error_summary}
          </div>
        ) : null}
        {run.output_summary ? (
          <p className="relative z-10 rounded-lg border border-brand-line/50 bg-canvas/85 px-3.5 py-2.5 text-[13px] text-ink-muted">
            结果摘要：{run.output_summary}
          </p>
        ) : null}
      </SpotlightSurface>

      {/* 运行中人工控制（T-21E）：仅治理扫描与管理员聊天可操作，其他任务只读提示 */}
      <AdminRunControlPanel
        agentRunId={run.agent_run_id}
        taskType={run.task_type}
        isRunActive={isRunning}
      />

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-col gap-3 p-5">
        <div className="relative z-10 flex items-center justify-between gap-2">
          <h3 className="co-heading text-[16px] text-ink">计划与步骤</h3>
          <span className="text-[12px] text-ink-subtle">{events.length} 条事件</span>
        </div>
        <OrnateRuleDivider className="relative z-10 -my-1" />
        {events.length === 0 ? (
          <p className="relative z-10 text-[13px] text-ink-subtle">无事件记录。</p>
        ) : (
          <ol className="relative z-10 flex flex-col gap-2.5 pl-6 text-[13px]">
            <span
              aria-hidden="true"
              className="co-timeline-track pointer-events-none absolute bottom-3 left-[7px] top-3 w-0.5 rounded-full bg-line"
            />
            {events.map((event, index) => (
              <li
                key={event.id}
                style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                className="co-stagger-in co-card-kinetic relative flex flex-wrap items-center gap-2 rounded-lg border border-line/80 bg-canvas/85 px-3 py-2 shadow-card"
              >
                <span
                  aria-hidden="true"
                  className={`absolute -left-[21px] top-3 size-2 rounded-full bg-brand ring-4 ring-brand-soft ${
                    isRunning && index === events.length - 1 ? "co-pulse-ring text-brand" : ""
                  }`}
                />
                <span className="font-mono text-[12px] text-ink-subtle">#{event.sequence_no}</span>
                <span className="font-medium text-ink">{AGENT_EVENT_LABELS[event.event_type] ?? event.event_type}</span>
                {event.tool_name ? (
                  <span className="rounded-full border border-brand-line/60 bg-brand-soft/60 px-2 py-0.5 font-mono text-[11.5px] text-brand-strong">
                    {event.tool_name}
                  </span>
                ) : null}
                {event.duration_ms !== null && event.duration_ms !== undefined ? (
                  <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-[11.5px] text-ink-subtle">
                    {event.duration_ms}ms
                  </span>
                ) : null}
                <span className="ml-auto font-mono text-[11.5px] text-ink-subtle">版本 v{event.plan_revision}</span>
              </li>
            ))}
          </ol>
        )}
      </SpotlightSurface>

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-col gap-3 p-5">
        <div className="relative z-10 flex items-center justify-between gap-2">
          <h3 className="co-heading text-[16px] text-ink">工具调用</h3>
          <span className="text-[12px] text-ink-subtle">{toolCalls.length} 次调用</span>
        </div>
        {toolCalls.length === 0 ? (
          <p className="relative z-10 text-[13px] text-ink-subtle">无工具调用。</p>
        ) : (
          <ul className="relative z-10 flex flex-col gap-2.5 text-[13px]">
            {toolCalls.map((call, index) => (
              <li
                key={call.id}
                style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                className="co-stagger-in co-card-kinetic rounded-lg border border-line bg-panel/75 px-3.5 py-2.5 shadow-card"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-ink">{call.tool_name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      call.status === "succeeded"
                        ? "bg-success-soft text-success-ink"
                        : "bg-danger-soft text-danger-ink"
                    }`}
                  >
                    {call.status === "succeeded" ? "成功" : "失败"}
                  </span>
                  {call.duration_ms !== null && call.duration_ms !== undefined ? (
                    <span className="font-mono text-[12px] text-ink-subtle">{call.duration_ms}ms</span>
                  ) : null}
                </div>
                <p className="mt-1.5 break-words text-[12px] text-ink-subtle">
                  参数：{call.args_summary ?? "—"} · 结果：{call.result_summary ?? "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </SpotlightSurface>

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-col gap-3 p-5">
        <div className="relative z-10 flex items-center justify-between gap-2">
          <h3 className="co-heading text-[16px] text-ink">关联治理工单</h3>
          <span className="text-[12px] text-ink-subtle">{relatedCases.length} 条</span>
        </div>
        {relatedCases.length === 0 ? (
          <p className="relative z-10 text-[13px] text-ink-subtle">本运行未关联工单。</p>
        ) : (
          <ul className="relative z-10 flex flex-col gap-2 text-[13px]">
            {relatedCases.map((item, index) => (
              <li
                key={item.id}
                style={{ "--co-stagger": index } as CSSProperties}
                className="co-stagger-in co-card-kinetic group flex flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas/85 px-3.5 py-2.5 break-words shadow-card"
              >
                <Link
                  href={`/admin/moderation/approvals?case_id=${item.id}`}
                  className="co-focusable inline-flex items-center gap-1 font-medium text-brand hover:underline"
                >
                  工单 #{item.id}
                  <ArrowRightIcon className="size-3.5 transition-transform duration-200 ease-pop motion-safe:group-hover:translate-x-0.5" />
                </Link>
                <span className="text-ink-muted">{item.reason}</span>
                <span className="ml-auto rounded-full bg-panel px-2 py-0.5 text-[11.5px] text-ink-subtle">
                  {CASE_STATUS_LABELS[item.status] ?? item.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SpotlightSurface>
    </div>
  );
}
