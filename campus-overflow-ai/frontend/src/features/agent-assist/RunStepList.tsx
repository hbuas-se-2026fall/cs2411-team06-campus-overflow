"use client";

// 运行步骤清单（治理助手 / 教学助手共用）：像待办一样逐条向下展开。
// 数据全部来自 Agent 的 step 事件——每一步是本次任务真实的规划与工具调用，
// 不再是页面里写死的固定说明文案。
import type { AgentSandboxList } from "@/api/agent-sandboxes";
import { RUN_STEP_STATUS_LABEL, stepSummary, type RunStep, type RunStepStatus } from "@/features/agent-chat/run-steps";

const ICONS: Record<RunStepStatus, string> = { pending: "○", running: "●", done: "✓", failed: "✕" };
const ICON_CLASS: Record<RunStepStatus, string> = {
  pending: "text-ink-subtle",
  running: "animate-pulse text-brand",
  done: "text-brand",
  failed: "text-danger",
};

export function RunStepList({
  steps,
  sending,
  sandbox,
  idleHint,
}: {
  steps: readonly RunStep[];
  sending: boolean;
  /** 隔离沙箱说明：仅管理端可读，教学助手不传 */
  sandbox?: AgentSandboxList | null;
  idleHint?: string;
}) {
  const summary = steps.length > 0 ? stepSummary(steps) : sending ? "准备中" : "待命";
  return (
    <section aria-label="运行步骤" className="rounded-lg border border-line bg-canvas">
      <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-3 py-1.5">
        <h3 className="text-[12px] font-semibold text-ink">运行步骤</h3>
        <span className="truncate text-[11px] text-ink-subtle" role="status">{summary}</span>
      </div>
      <ol className="flex max-h-[164px] flex-col gap-1.5 overflow-y-auto px-3 py-2">
        {steps.length === 0 ? (
          <li className="text-[12px] text-ink-subtle">{idleHint ?? "发出问题后，这里会按这次任务的实际步骤逐条展开。"}</li>
        ) : steps.map((step) => (
          <li key={step.id} className="flex items-start gap-2 text-[12px]">
            <span aria-hidden="true" className={`mt-[1px] w-[10px] shrink-0 text-center ${ICON_CLASS[step.status]}`}>
              {ICONS[step.status]}
            </span>
            <span className="min-w-0 flex-1">
              <span className={step.status === "pending" ? "text-ink-muted" : "text-ink"}>
                {step.label ?? step.id}
              </span>
              {step.detail ? <span className="ml-2 font-mono text-[11px] text-ink-subtle">{step.detail}</span> : null}
            </span>
            <span className="shrink-0 text-[11px] text-ink-subtle">{RUN_STEP_STATUS_LABEL[step.status]}</span>
          </li>
        ))}
      </ol>
      {sandbox && sandbox.items.length > 0 ? (
        <div aria-label="沙箱" className="flex flex-wrap items-center gap-1.5 border-t border-line-subtle px-3 py-1.5">
          <span className="text-[11px] font-medium text-ink-subtle">沙箱</span>
          {sandbox.items.map((item) => (
            <span
              key={item.key}
              title={`${item.purpose}；${item.boundary}`}
              className="rounded-sm border border-line-subtle bg-panel px-1.5 py-0.5 text-[11px] text-ink-muted"
            >
              {item.name}
            </span>
          ))}
          <span className="text-[11px] text-ink-subtle">{sandbox.online_probe ? "在线探测" : "手动验证"}</span>
        </div>
      ) : null}
    </section>
  );
}
