"use client";

// 智能助手运行列表（T-16-B，US-18）：状态/任务类型筛选 + 运行表 + 详情入口。
// 数据源 GET /api/governance/agent-runs（仅管理员）；失败运行以醒目样式呈现。
import { useState, type CSSProperties } from "react";
import Link from "next/link";

import {
  drainPoolSlot, fetchAgentPool, fetchAgentRuns, terminatePoolSlot,
  type AgentPoolSlot, type AgentPoolStatus,
} from "@/api/agent-runs";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Pagination,
  StatusBadge,
  Select,
  TabNav,
} from "@/shared/components";
import { AiStarburstMark, ObservatoryOrbArt, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

import { AGENT_STATUS_LABELS, AGENT_TASK_TYPE_LABELS } from "./agentLabels";

const PAGE_SIZE = 20;

const STATUS_TABS = [
  { key: "all", label: "全部" },
  { key: "running", label: "运行中" },
  { key: "succeeded", label: "已成功" },
  { key: "failed", label: "已失败" },
];

const ACTOR_LABELS: Record<string, string> = {
  main: "主助手", governance: "治理子助手", qa: "问答子助手",
};

const SLOT_STATE_LABELS: Record<string, string> = {
  idle: "空闲", leased: "已分配", running: "运行中", draining: "让位中",
};

function formatWait(milliseconds: number): string {
  return `${Math.round(milliseconds / 1000)} 秒`;
}

function AgentPoolPanel({
  status, onAction,
}: {
  status: AgentPoolStatus | null | undefined;
  onAction: (slotId: string, action: "drain" | "terminate") => void;
}) {
  if (!status) return null;
  const canOperate = (slot: AgentPoolSlot) => slot.state === "running" || slot.state === "leased";
  return (
    <div className="relative z-10 mt-3">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {status.slots.map((slot, index) => {
          const busy = slot.state !== "idle";
          return (
            <SpotlightSurface
              key={slot.slot_id}
              tone={busy ? "gilded" : "paper"}
              ornateCorners
              style={{ "--co-stagger": index } as CSSProperties}
              className={`co-stagger-in co-card-kinetic min-w-0 rounded-lg border p-2.5 text-xs tabular-nums sm:p-3 ${
                busy
                  ? "co-sandbox-busy border-brand-line text-ink shadow-card"
                  : "border-line bg-canvas/90 text-ink-subtle"
              }`}
            >
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-ink">{slot.slot_id}</span>
                <span className="inline-flex items-center gap-1.5">
                  {busy ? (
                    <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
                  ) : (
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-line" />
                  )}
                  <span>{SLOT_STATE_LABELS[slot.state] ?? slot.state}</span>
                </span>
              </div>
              {slot.job_id ? (
                <div className="relative z-10 mt-1 truncate font-mono text-[11px]" title={slot.job_id}>{slot.job_id}</div>
              ) : null}
              {slot.supporting_governance ? (
                <div className="relative z-10 mt-1 inline-block rounded-full border border-brand-line bg-brand-soft px-2 py-0.5 text-[10.5px] font-medium text-brand-strong">
                  支援治理
                </div>
              ) : null}
              {canOperate(slot) ? (
                <div className="relative z-10 mt-2 flex flex-wrap gap-3">
                  {slot.slot_kind === "qa" && slot.supporting_governance ? (
                    <button
                      type="button"
                      className="co-focusable min-h-8 cursor-pointer text-xs font-medium text-brand hover:underline"
                      onClick={() => onAction(slot.slot_id, "drain")}
                    >
                      让位
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="co-focusable min-h-8 cursor-pointer text-xs font-medium text-danger-ink hover:underline"
                    onClick={() => onAction(slot.slot_id, "terminate")}
                  >
                    终止
                  </button>
                </div>
              ) : null}
            </SpotlightSurface>
          );
        })}
      </div>
      <p className="mt-2.5 text-[12px] text-ink-subtle">
        问答排队 {status.queues.qa.waiting}（最长 {formatWait(status.queues.qa.oldest_wait_ms)}）
        {" · "}
        治理排队 {status.queues.governance.waiting}（最长 {formatWait(status.queues.governance.oldest_wait_ms)}）
      </p>
    </div>
  );
}

export function AdminAgentRunsView() {
  const [status, setStatus] = useState("all");
  const [taskType, setTaskType] = useState("all");
  const [page, setPage] = useState(1);

  const state = useAsyncData(
    () => fetchAgentRuns({
      status: status === "all" ? undefined : status,
      task_type: taskType === "all" ? undefined : taskType,
      page,
      page_size: PAGE_SIZE,
    }),
    [status, taskType, page],
  );
  const poolState = useAsyncData(() => fetchAgentPool(), []);
  const [poolActionError, setPoolActionError] = useState<string | null>(null);
  const runs = state.data?.items ?? [];

  const runPoolAction = (slotId: string, action: "drain" | "terminate") => {
    const label = action === "drain" ? "让位" : "终止";
    const extra = action === "terminate"
      ? "终止后已执行的后端动作不会回滚。"
      : "任务会在最近的安全检查点归还。";
    if (!window.confirm(`确认对槽位 ${slotId} 执行${label}？${extra}`)) return;
    setPoolActionError(null);
    void (action === "drain" ? drainPoolSlot(slotId) : terminatePoolSlot(slotId))
      .then(() => poolState.reload())
      .catch((error: unknown) => {
        setPoolActionError(error instanceof Error ? error.message : "运行池操作失败");
      });
  };

  const hasActiveSlot = Boolean(poolState.data?.slots.some((slot) => slot.state !== "idle"));

  return (
    <div className="flex flex-col gap-4">
      <SpotlightSurface
        tone="gilded"
        filigree
        className="co-ai-surface co-filigree-card group flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
      >
        <div className="relative z-10 min-w-0 flex-1">
          <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
            <AiStarburstMark className="size-3.5 text-brand" />
            <span>运行观测</span>
          </p>
          <h2 className="co-display mt-1 text-[clamp(24px,2.8vw,32px)] text-ink">
            智能助手进程与运行记录
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            逐条查看运行状态、任务类型、来源、失败原因与完整调用链。
          </p>
        </div>
        <ObservatoryOrbArt active={hasActiveSlot || runs.some((r) => r.status === "running")} className="relative z-10 size-14 sm:size-16" />
      </SpotlightSurface>

      <SpotlightSurface as="section" ornateCorners className="co-surface co-ornate-frame p-4 sm:p-5">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <h3 className="co-heading flex items-center gap-2 text-[16px] text-ink">
            {hasActiveSlot ? (
              <span aria-hidden="true" className="co-pulse-ring size-2 rounded-full bg-brand text-brand" />
            ) : null}
            <span>运行池</span>
          </h3>
          <span className="rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono text-[11.5px] text-ink-subtle">
            {poolState.data ? `实例 ${poolState.data.instance_id}` : "3 治理 + 5 问答"}
          </span>
        </div>
        {poolState.isLoading ? (
          <p className="relative z-10 mt-2 text-[12px] text-ink-subtle">运行池状态加载中…</p>
        ) : null}
        {poolState.error ? (
          <p className="relative z-10 mt-2 text-[12px] text-danger-ink">运行池状态加载失败：{poolState.error}</p>
        ) : null}
        {poolActionError ? (
          <p className="relative z-10 mt-2 text-[12px] text-danger-ink">运行池操作失败：{poolActionError}</p>
        ) : null}
        <AgentPoolPanel status={poolState.data} onAction={runPoolAction} />
      </SpotlightSurface>

      <OrnateRuleDivider className="-my-1" />

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="relative z-10 w-full sm:w-[170px]">
          <Select
            label="任务类型"
            value={taskType}
            onChange={(event) => {
              setTaskType(event.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "全部类型" },
              ...Object.entries(AGENT_TASK_TYPE_LABELS).map(([value, label]) => ({
                value, label,
              })),
            ]}
          />
        </div>
        <div className="relative z-10 min-w-0 flex-1">
          <TabNav
            tabs={STATUS_TABS}
            active={status}
            onChange={(next) => {
              setStatus(next);
              setPage(1);
            }}
          />
        </div>
      </SpotlightSurface>

      {state.isLoading ? <LoadingSkeleton variant="detail" count={3} /> : null}
      {state.error !== null ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : null}

      {!state.isLoading && state.error === null ? (
        <>
          <SpotlightSurface ornateCorners className="co-surface co-ornate-frame min-w-0 overflow-x-auto">
            <table className="relative z-10 w-full tabular-nums min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
                  <th scope="col" className="py-3 pl-5 pr-4 font-semibold">运行编号</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">任务类型</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">归属用户</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">来源</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">状态</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">摘要</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">时间</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run, index) => (
                  <tr
                    key={run.agent_run_id}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    className={`co-stagger-in group border-b border-line text-[13px] transition-colors duration-150 ${
                      run.status === "failed" ? "bg-danger-soft/40 hover:bg-danger-soft/65" : "hover:bg-brand-soft/65"
                    }`}
                  >
                    <td className="py-3 pl-5 pr-4 font-mono text-[12px]">
                      {run.agent_run_id.slice(0, 8)}…
                    </td>
                    <td className="py-3 pr-4 font-medium text-ink">
                      {AGENT_TASK_TYPE_LABELS[run.task_type] ?? run.task_type}
                    </td>
                    <td className="py-3 pr-4">
                      {run.user_id ? `用户 #${run.user_id}` : "系统"}
                    </td>
                    <td className="py-3 pr-4 text-[12px]">
                      {run.actor_kind
                        ? `${ACTOR_LABELS[run.actor_kind] ?? run.actor_kind}${run.slot_id ? ` · ${run.slot_id}` : ""}`
                        : "—"}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1.5">
                        {run.status === "running" ? (
                          <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
                        ) : null}
                        <StatusBadge
                          tone={run.status === "failed" ? "risk" : run.status === "succeeded" ? "done" : "active"}
                          label={AGENT_STATUS_LABELS[run.status] ?? run.status}
                        />
                      </span>
                      {run.error_summary ? (
                        <span className="ml-2 text-[12px] text-ink-subtle" title={run.error_summary}>
                          {run.error_summary.slice(0, 20)}
                        </span>
                      ) : null}
                    </td>
                    <td className="max-w-[240px] truncate py-3 pr-4" title={run.input_summary}>
                      {run.input_summary}
                    </td>
                    <td className="py-3 pr-4 text-[12px]">
                      {new Date(run.created_at).toLocaleString("zh-CN")}
                    </td>
                    <td className="py-3 pr-4">
                      <Link
                        href={`/admin/agent/runs/${encodeURIComponent(run.agent_run_id)}`}
                        className="co-focusable inline-flex min-h-9 items-center gap-1 font-medium text-brand hover:text-brand-strong hover:underline"
                      >
                        调用链
                        <ArrowRightIcon className="size-3.5 transition-transform duration-200 ease-pop motion-safe:group-hover:translate-x-0.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SpotlightSurface>
          {runs.length === 0 ? (
            <EmptyState
              title="暂无运行记录"
              description="当前筛选条件下没有 智能助手运行。用户使用智能功能或系统调度触发后此处展示。"
            />
          ) : (
            <>
              <p className="text-[12px] text-ink-subtle">共 {state.data?.total ?? 0} 条</p>
              {(state.data?.total ?? 0) > PAGE_SIZE ? (
                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={state.data?.total ?? 0}
                  onChange={setPage}
                />
              ) : null}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
