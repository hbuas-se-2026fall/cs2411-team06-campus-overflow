"use client";

// 审核队列（T-15-D 接真实数据）：状态 Tab + 来源筛选 + 工单表 + 行内处理入口。
// 数据源 GET /api/governance/moderation/cases（仅管理员，后端二次鉴权）；
// [处理] 跳转审批中心并定位工单；本页只读，处置动作在审批中心完成。
import { CASE_STATUS_LABELS, RISK_LABELS, SOURCE_LABELS, TARGET_LABELS } from "@/features/agent-assist/moderationLabels";
import { useState, type CSSProperties } from "react";
import Link from "next/link";

import { fetchModerationCases } from "@/api/governance";
import { reviewCasePrompt } from "@/features/agent-assist/AdminReviewPanel";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Pagination,
  StatusBadge,
  Select,
  TabNav,
} from "@/shared/components";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import { ApprovalRequestPanel } from "./ApprovalRequestPanel";

const PAGE_SIZE = 20;

const STATUS_TABS = [
  { key: "pending", label: "待处理" },
  { key: "agent_proposed", label: "助手已提议" },
  { key: "manager_directed", label: "管理员通道" },
  { key: "executed", label: "已执行" },
  { key: "rejected", label: "已拒绝" },
];

export function ModerationCasesView() {
  const [activeTab, setActiveTab] = useState("pending");
  const [source, setSource] = useState("all");
  const [page, setPage] = useState(1);

  const state = useAsyncData(
    () => fetchModerationCases({
      status: activeTab,
      source: source === "all" ? undefined : source,
      page,
      page_size: PAGE_SIZE,
    }),
    [activeTab, source, page],
  );

  const cases = state.data?.items ?? [];
  const total = state.data?.total ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame p-4">
        <details className="relative z-10">
          <summary className="co-focusable cursor-pointer text-[13px] font-semibold text-brand hover:text-brand-strong">
            预览治理动作并提交待审核申请
          </summary>
          <div className="mt-3"><ApprovalRequestPanel /></div>
        </details>
      </SpotlightSurface>

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-wrap items-end justify-between gap-3 p-4">
        <div className="relative z-10 w-full sm:w-[160px]">
          <Select
            label="来源"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setPage(1);
            }}
            options={[
              { value: "all", label: "全部来源" },
              { value: "agent", label: "助手发起" },
              { value: "admin", label: "管理员创建" },
            ]}
          />
        </div>
        <div className="relative z-10 min-w-0 flex-1">
          <TabNav
            tabs={STATUS_TABS}
            active={activeTab}
            onChange={(next) => {
              setActiveTab(next);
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
            <table className="relative z-10 w-full tabular-nums min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
                  <th scope="col" className="py-3 pl-5 pr-4 font-semibold">编号</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">目标</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">风险</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">来源</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">原因</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">状态</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((item, index) => (
                  <tr
                    key={item.id}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    // 待处理工单可拖进右侧治理助手：拖拽载荷就是给模型的请求文本
                    draggable={item.status === "pending" || item.status === "agent_proposed"}
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "copy";
                      event.dataTransfer.setData("text/plain", reviewCasePrompt(item));
                    }}
                    className="co-stagger-in group border-b border-line text-[13px] transition-colors duration-150 ease-standard hover:bg-brand-soft/65"
                  >
                    <td className="py-3 pl-5 pr-4 font-mono text-ink-muted">#{item.id}</td>
                    <td className="py-3 pr-4 font-medium text-ink">
                      {TARGET_LABELS[item.target_type] ?? item.target_type} #{item.target_id}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.risk_level === "high"
                            ? "bg-danger-soft text-danger-ink"
                            : item.risk_level === "medium"
                              ? "bg-warning-soft text-warning-ink"
                              : "bg-panel text-ink-subtle"
                        }`}
                      >
                        {item.risk_level === "high" && (item.status === "pending" || item.status === "agent_proposed") ? (
                          <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-danger text-danger" />
                        ) : null}
                        {RISK_LABELS[item.risk_level] ?? item.risk_level}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-ink-muted">{SOURCE_LABELS[item.source] ?? item.source}</td>
                    <td className="max-w-[280px] truncate py-3 pr-4" title={item.reason}>
                      {item.reason}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <StatusBadge
                        tone={item.status === "pending" ? "open" : item.status === "agent_proposed" ? "active" : "closed"}
                        label={CASE_STATUS_LABELS[item.status] ?? item.status}
                      />
                    </td>
                    <td className="py-3 pr-4">
                      {item.status === "pending" || item.status === "agent_proposed" ? (
                        <Link
                          href={`/admin/moderation/approvals?case_id=${item.id}`}
                          className="co-focusable inline-flex min-h-9 items-center gap-1 font-medium text-brand hover:text-brand-strong hover:underline"
                        >
                          处理
                          <ArrowRightIcon className="size-3.5 transition-transform duration-200 ease-pop motion-safe:group-hover:translate-x-0.5" />
                        </Link>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SpotlightSurface>
          {cases.length === 0 ? (
            <EmptyState
              title="暂无工单"
              description="当前筛选条件下没有审核工单。智能助手静默巡检发现中高风险内容时会自动创建。"
            />
          ) : (
            <>
              <p className="text-[12px] text-ink-subtle">共 {total} 条</p>
              {total > PAGE_SIZE ? (
                <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
              ) : null}
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
