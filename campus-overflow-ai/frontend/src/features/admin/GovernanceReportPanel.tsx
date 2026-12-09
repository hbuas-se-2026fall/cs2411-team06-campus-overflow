"use client";

// 治理助手模块内的右侧「治理工单报告」面板（手风琴）：
// - 收起态是一条 44px 竖排导轨，带待审数徽标，保证入口常驻可见
// - 展开后向左占约 1/4 视宽（clamp 320~420px），对话区同时被压缩，不是浮层遮挡
// - 卡片可拖进对话输入框；也可点「带入对话」把工单转成分析请求
// - 底部保留批量治理：选处置方式 + 写说明 + 二次确认后逐条执行
import { useCallback, useMemo, useState } from "react";

import { fetchAdminOverview, fetchModerationCases, resolveModerationCase } from "@/api/governance";
import { reviewCasePrompt } from "@/features/agent-assist/AdminReviewPanel";
import { ConfirmDialog } from "@/shared/components";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { AdminOverview, ModerationCaseList, ModerationCaseListItem } from "@/shared/types/governance";

const MESSAGE_MAX = 2000;
/** 批量治理指令：直接说「全部治理」就走本地批量处置，不绕模型 */
const BATCH_PATTERN = /(全部治理|一键治理|批量治理|全部处理|全部工单)/;
const TARGET_LABELS: Record<string, string> = {
  question: "问题",
  answer: "回答",
  comment: "评论",
  user: "用户",
};

export const BATCH_DECISIONS = [
  { value: "skip", label: "驳回（不改动内容）" },
  { value: "hide", label: "隐藏内容" },
  { value: "warn", label: "警告作者" },
  { value: "delete", label: "删除内容（不可恢复）" },
] as const;

/** 命中即进入批量处置面板；纯文本判定，便于单测 */
export function isBatchGovernanceCommand(text: string): boolean {
  return BATCH_PATTERN.test(text.trim());
}

export function batchFeedbackText(count: number, decisionLabel: string): string {
  return `批量治理：${count} 条待审工单统一处置为「${decisionLabel}」`;
}

/** 相对时间：列表只关心「多久没处理」，不显示完整时间戳 */
export function formatRelative(iso: string, now = Date.now()): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  const date = new Date(time);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

const riskTone = (risk: string): { dot: string; chip: string; label: string } => {
  if (risk === "high") return { dot: "bg-danger", chip: "bg-danger/10 text-danger", label: "高风险" };
  if (risk === "medium") {
    return { dot: "bg-warning-ink", chip: "bg-warning-soft text-warning-ink", label: "中风险" };
  }
  return { dot: "bg-ink-subtle", chip: "bg-panel text-ink-muted", label: "低风险" };
};

interface BatchState {
  cases: ModerationCaseListItem[];
  decision: string;
  feedback: string;
  running: boolean;
  result: string | null;
}

export function GovernanceReportPanel({ onUseCase }: { onUseCase?: (prompt: string) => void }) {
  const [open, setOpen] = useState(false);
  const [batch, setBatch] = useState<BatchState | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // 待审列表与总览一起取：徽标与 KPI 都要用，总览失败不影响列表
  const state = useAsyncData(
    () => Promise.all([
      fetchModerationCases({ status: "pending", page: 1, page_size: 20 }),
      fetchAdminOverview().catch(() => null),
    ]),
    [],
  );
  const cases: ModerationCaseList["items"] | null = state.data?.[0].items ?? null;
  const overview: AdminOverview | null = state.data?.[1] ?? null;
  const error = state.error;
  const reload = state.reload;

  const pendingTotal = overview?.pending_cases ?? cases?.length ?? 0;
  const highRisk = useMemo(
    () => (cases ?? []).filter((item) => item.risk_level === "high").length,
    [cases],
  );

  const startBatch = useCallback(async () => {
    setOpen(true);
    setBatch({ cases: [], decision: "skip", feedback: "", running: false, result: null });
    try {
      const data = await fetchModerationCases({ status: "pending", page: 1, page_size: 50 });
      setBatch((prev) => (prev ? { ...prev, cases: data.items } : prev));
    } catch {
      setBatch((prev) => (prev ? { ...prev, result: "待审工单加载失败，请稍后重试" } : prev));
    }
  }, []);

  const runBatch = useCallback(async () => {
    if (!batch || batch.cases.length === 0) return;
    const label = BATCH_DECISIONS.find((item) => item.value === batch.decision)?.label ?? batch.decision;
    const feedback = batch.feedback.trim() || batchFeedbackText(batch.cases.length, label);
    setConfirmOpen(false);
    setBatch((prev) => (prev ? { ...prev, running: true, result: null } : prev));
    let done = 0;
    let failed = 0;
    for (const item of batch.cases) {
      try {
        await resolveModerationCase(item.id, { decision: batch.decision, manager_feedback: feedback });
        done += 1;
      } catch {
        failed += 1;
      }
    }
    setBatch((prev) => (prev ? {
      ...prev,
      running: false,
      result: failed === 0
        ? `已处置 ${done} 条`
        : `已处置 ${done} 条，${failed} 条失败（权限或状态已变），请到审批中心复核`,
    } : prev));
    reload();
  }, [batch, reload]);

  const badge = pendingTotal > 0 ? (
    <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 py-0.5 text-[10px] font-semibold leading-none text-white">
      {pendingTotal > 99 ? "99+" : pendingTotal}
    </span>
  ) : null;

  if (!open) {
    return (
      <div className="sticky top-0 flex h-[calc(100vh-96px)] shrink-0 items-start">
        <button
          type="button"
          aria-label="展开治理工单报告"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("text/plain")) return;
            event.preventDefault();
            setOpen(true);
          }}
          className="co-focusable group flex w-11 flex-col items-center gap-3 rounded-l-lg border border-r-0 border-line bg-canvas py-4 text-ink-muted transition-colors duration-150 ease-standard hover:border-brand/30 hover:bg-panel hover:text-ink"
        >
          <span aria-hidden className="text-[12px] text-ink-subtle group-hover:text-brand">◧</span>
          <span className="text-[13px] font-medium tracking-wide [writing-mode:vertical-rl]">
            治理工单报告
          </span>
          {badge}
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="治理工单报告"
      className="sticky top-0 flex h-[calc(100vh-96px)] w-[clamp(320px,24vw,420px)] shrink-0 flex-col overflow-hidden rounded-lg border border-line bg-canvas shadow-sm"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("text/plain")) event.preventDefault();
      }}
    >
      <header className="flex shrink-0 items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            治理工单报告
            {badge}
          </h2>
          <p className="mt-0.5 text-[11.5px] text-ink-subtle">
            待处理 {pendingTotal} 条{highRisk > 0 ? ` · 其中高风险 ${highRisk} 条` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => void startBatch()}
            className="co-focusable rounded-md border border-line px-2 py-1 text-[12px] text-ink-muted transition-colors duration-150 ease-standard hover:border-danger/40 hover:text-danger"
          >
            全部治理
          </button>
          <button
            type="button"
            aria-label="收起治理工单报告"
            aria-expanded
            onClick={() => setOpen(false)}
            className="co-focusable rounded-md px-2 py-1 text-[13px] text-ink-subtle transition-colors duration-150 ease-standard hover:bg-panel hover:text-ink"
          >
            ⟩
          </button>
        </div>
      </header>

      <div className="grid shrink-0 grid-cols-3 gap-2 px-4 py-3">
        <Stat label="待处理" value={overview?.pending_cases} tone="danger" />
        <Stat label="AI 提案" value={overview?.agent_proposed_cases} tone="brand" />
        <Stat label="待处理申诉" value={overview?.pending_appeals} tone="muted" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        {error !== null ? (
          <p role="alert" className="rounded-md bg-danger/10 px-3 py-2 text-[12px] text-danger">
            工单加载失败：{error}
          </p>
        ) : null}
        {cases === null && error === null ? <SkeletonList /> : null}
        {cases !== null && cases.length === 0 && error === null ? (
          <div className="mt-6 rounded-lg border border-dashed border-line bg-panel/60 px-4 py-8 text-center">
            <p className="text-[13px] font-medium text-ink">当前没有待处理工单</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-subtle">
              巡检与用户举报产生的新工单会自动出现在这里。
            </p>
          </div>
        ) : null}
        <ul className="flex flex-col gap-2">
          {(cases ?? []).map((item) => (
            <li key={item.id}>
              <article
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", reviewCasePrompt(item));
                  event.dataTransfer.effectAllowed = "copy";
                }}
                className="group cursor-grab rounded-lg border border-line bg-panel p-3 transition-[border-color,box-shadow,transform] duration-150 ease-standard hover:-translate-y-px hover:border-brand/40 hover:shadow-sm active:cursor-grabbing"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-ink-muted">
                    <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${riskTone(item.risk_level).dot}`} />
                    <span className="truncate">
                      #{item.id} · {TARGET_LABELS[item.target_type] ?? item.target_type} #{item.target_id}
                    </span>
                  </span>
                  <time className="shrink-0 text-[11px] text-ink-subtle" dateTime={item.created_at}>
                    {formatRelative(item.created_at)}
                  </time>
                </div>
                <p className={`mt-1.5 text-[12.5px] leading-relaxed text-ink ${expanded ? "" : "line-clamp-2"}`}>
                  {item.reason}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium ${riskTone(item.risk_level).chip}`}>
                    {riskTone(item.risk_level).label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseCase?.(reviewCasePrompt(item))}
                    className="co-focusable rounded px-1.5 py-0.5 text-[11.5px] text-brand opacity-0 transition-opacity duration-150 ease-standard hover:underline focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    带入对话
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
        {(cases ?? []).length > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="co-focusable mt-2 w-full rounded-md py-1.5 text-[11.5px] text-ink-subtle transition-colors duration-150 ease-standard hover:bg-panel hover:text-ink"
          >
            {expanded ? "收起长文本" : "展开完整工单原因"}
          </button>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-line px-4 py-2.5">
        <p className="text-[11px] leading-relaxed text-ink-subtle">
          把卡片拖进左侧输入框，或说「全部治理」批量处置；执行前都会二次确认。
        </p>
      </div>

      {batch ? (
        <section aria-label="批量治理" className="shrink-0 border-t border-line bg-panel px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink">
              批量治理 · {batch.cases.length} 条待审
            </h3>
            <button
              type="button"
              onClick={() => setBatch(null)}
              className="co-focusable text-[12px] text-ink-subtle hover:text-ink"
            >
              取消
            </button>
          </div>
          {batch.cases.length === 0 ? (
            <p className="mt-2 text-[12px] text-ink-subtle">{batch.result ?? "没有待审工单。"}</p>
          ) : (
            <>
              <ul className="mt-2 max-h-24 overflow-y-auto text-[12px] text-ink-muted">
                {batch.cases.map((item) => (
                  <li key={item.id} className="truncate">#{item.id} {item.target_type} #{item.target_id} · {item.reason}</li>
                ))}
              </ul>
              <label className="mt-2 flex items-center gap-2 text-[12px] text-ink-muted">
                处置方式
                <select
                  value={batch.decision}
                  onChange={(event) => setBatch((prev) => (prev ? { ...prev, decision: event.target.value } : prev))}
                  className="rounded border border-line bg-canvas px-2 py-1 text-[12px] text-ink"
                >
                  {BATCH_DECISIONS.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </label>
              <input
                value={batch.feedback}
                onChange={(event) => setBatch((prev) => (prev ? { ...prev, feedback: event.target.value.slice(0, MESSAGE_MAX) } : prev))}
                aria-label="处置说明"
                placeholder="处置说明（留空自动生成）"
                className="mt-2 w-full rounded border border-line bg-canvas px-2 py-1 text-[12px]"
              />
              <button
                type="button"
                disabled={batch.running}
                onClick={() => setConfirmOpen(true)}
                className="co-focusable mt-2 w-full rounded-md bg-danger px-3 py-2 text-[12.5px] font-medium text-white transition-colors duration-150 ease-standard hover:bg-danger-strong disabled:opacity-60"
              >
                {batch.running ? "执行中…" : `确认治理全部 ${batch.cases.length} 条`}
              </button>
              {batch.result ? <p role="status" className="mt-2 text-[12px] text-ink-muted">{batch.result}</p> : null}
            </>
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        danger
        busy={batch?.running ?? false}
        title="批量治理确认"
        description={
          batch
            ? `将对 ${batch.cases.length} 条待审工单执行「${BATCH_DECISIONS.find((item) => item.value === batch.decision)?.label ?? batch.decision}」，不可撤销。`
            : ""
        }
        confirmLabel="确认执行"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void runBatch()}
      />
    </aside>
  );
}

function Stat({ label, value, tone }: { label: string; value?: number; tone: "danger" | "brand" | "muted" }) {
  const valueTone = tone === "danger" ? "text-danger" : tone === "brand" ? "text-brand" : "text-ink";
  return (
    <div className="rounded-lg border border-line bg-panel px-2.5 py-2">
      <p className={`text-[17px] font-semibold leading-tight tabular-nums ${valueTone}`}>
        {value === undefined ? "—" : value}
      </p>
      <p className="mt-0.5 text-[11px] text-ink-subtle">{label}</p>
    </div>
  );
}

function SkeletonList() {
  return (
    <ul className="flex flex-col gap-2" aria-hidden>
      {[0, 1, 2].map((index) => (
        <li key={index} className="animate-pulse rounded-lg border border-line bg-panel p-3">
          <div className="h-2.5 w-24 rounded bg-line" />
          <div className="mt-2 h-2.5 w-full rounded bg-line" />
          <div className="mt-1.5 h-2.5 w-2/3 rounded bg-line" />
        </li>
      ))}
    </ul>
  );
}
