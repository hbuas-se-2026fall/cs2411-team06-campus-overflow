"use client";

// 智能助手运行调用链详情（T-16-B，US-18）：运行信息 + 计划/步骤事件 + 工具调用 +
// 关联工单四段聚合；trace id 全程可追溯，失败原因醒目呈现。
import Link from "next/link";

import { CASE_STATUS_LABELS } from "@/features/agent-assist/moderationLabels";
import { fetchAgentRunTrace } from "@/api/agent-runs";
import {
  Card,
  ErrorState,
  LoadingSkeleton,
} from "@/shared/components";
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

  return (
    <div className="flex min-w-0 flex-col gap-4 tabular-nums [overflow-wrap:anywhere]">
      <nav className="flex min-w-0 flex-wrap items-center gap-2 font-mono text-[12px] text-ink-subtle" aria-label="面包屑">
        <Link href="/admin?panel=runs" className="co-focusable shrink-0 font-semibold text-ink-muted hover:text-brand">
          运行记录
        </Link>
        <span aria-hidden="true" className="shrink-0 text-brand">/</span>
        <span className="min-w-0 break-all font-mono">{run.agent_run_id}</span>
      </nav>

      <Card className="flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="co-heading text-[20px] text-ink">
            {AGENT_TASK_TYPE_LABELS[run.task_type] ?? run.task_type}
            <span className={`ml-3 text-[13px] font-normal ${run.status === "failed" ? "text-danger-ink" : "text-ink-muted"}`}>
              {AGENT_STATUS_LABELS[run.status] ?? run.status}
            </span>
          </h2>
          <span className="min-w-0 break-all font-mono text-[12px] text-ink-subtle">
            追踪号：{run.trace_id}
          </span>
        </div>
        <p className="text-[13px] text-ink-muted">
          {run.user_id ? `归属：用户 #${run.user_id}` : "归属：系统运行"} ·
          开始 {new Date(run.created_at).toLocaleString("zh-CN")}
        </p>
        {run.error_summary ? (
          <div className="rounded-md border border-danger-line bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-ink">
            失败原因：{run.error_summary}
          </div>
        ) : null}
        {run.output_summary ? (
          <p className="text-[13px] text-ink-muted">结果摘要：{run.output_summary}</p>
        ) : null}
      </Card>

      {/* 运行中人工控制（T-21E）：仅治理扫描与管理员聊天可操作，其他任务只读提示 */}
      <AdminRunControlPanel
        agentRunId={run.agent_run_id}
        taskType={run.task_type}
        isRunActive={run.status === "running"}
      />

      <Card className="flex flex-col gap-2 p-5">
        <h3 className="text-[15px] font-semibold text-ink">计划与步骤</h3>
        {events.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">无事件记录。</p>
        ) : (
          <ol className="flex flex-col gap-1 text-[13px]">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center gap-2">
                <span className="text-ink-subtle">#{event.sequence_no}</span>
                <span>{AGENT_EVENT_LABELS[event.event_type] ?? event.event_type}</span>
                {event.tool_name ? (
                  <span className="rounded-full border border-line bg-panel px-1.5 py-0.5 text-[12px]">{event.tool_name}</span>
                ) : null}
                {event.duration_ms !== null && event.duration_ms !== undefined ? (
                  <span className="text-[12px] text-ink-subtle">{event.duration_ms}ms</span>
                ) : null}
                <span className="text-[12px] text-ink-subtle">版本 v{event.plan_revision}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card className="flex flex-col gap-2 p-5">
        <h3 className="text-[15px] font-semibold text-ink">工具调用</h3>
        {toolCalls.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">无工具调用。</p>
        ) : (
          <ul className="flex flex-col gap-2 text-[13px]">
            {toolCalls.map((call) => (
              <li key={call.id} className="rounded-md border border-line bg-panel px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{call.tool_name}</span>
                  <span className={call.status === "succeeded" ? "text-success-ink" : "text-danger-ink"}>
                    {call.status === "succeeded" ? "成功" : "失败"}
                  </span>
                  {call.duration_ms !== null && call.duration_ms !== undefined ? (
                    <span className="text-[12px] text-ink-subtle">{call.duration_ms}ms</span>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-[12px] text-ink-subtle">
                  参数：{call.args_summary ?? "—"} · 结果：{call.result_summary ?? "—"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="flex flex-col gap-2 p-5">
        <h3 className="text-[15px] font-semibold text-ink">关联治理工单</h3>
        {relatedCases.length === 0 ? (
          <p className="text-[13px] text-ink-subtle">本运行未关联工单。</p>
        ) : (
          <ul className="flex flex-col gap-1 text-[13px]">
            {relatedCases.map((item) => (
              <li key={item.id} className="break-words">
                <Link
                  href={`/admin/moderation/approvals?case_id=${item.id}`}
                  className="co-focusable text-brand hover:underline"
                >
                  工单 #{item.id}
                </Link>
                <span className="ml-2 text-ink-muted">{item.reason}</span>
                <span className="ml-2 text-[12px] text-ink-subtle">{CASE_STATUS_LABELS[item.status] ?? item.status}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
