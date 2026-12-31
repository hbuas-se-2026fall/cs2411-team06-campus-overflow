"use client";

import { useState, type CSSProperties } from "react";

import { getMyReputation } from "@/api/reputation";
import { timeAgo } from "@/features/questions/timeAgo";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Pagination,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { TrophyIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

const PAGE_SIZE = 10;

// 变动列（§2.12）：正数红 +、负数绿 −；0 中性展示
function DeltaCell({ delta }: { delta: number }) {
  if (delta > 0) {
    return (
      <span className="inline-flex rounded-full border border-danger-line/60 bg-danger-soft/75 px-2 py-0.5 font-mono text-[12px] font-bold tabular-nums text-danger-ink">
        +{delta}
      </span>
    );
  }
  if (delta < 0) {
    return (
      <span className="inline-flex rounded-full border border-success/30 bg-success-soft/75 px-2 py-0.5 font-mono text-[12px] font-bold tabular-nums text-success-ink">
        {delta}
      </span>
    );
  }
  return <span className="font-mono text-ink-subtle">{delta}</span>;
}

// 声望流水账本（§2.12 右 7 列）：流动光束时间轴 + 错峰流水条目 + 分页
export function ReputationLedger() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, reload } = useAsyncData(
    () => getMyReputation({ page, page_size: PAGE_SIZE }),
    [page],
  );

  if (isLoading) {
    return (
      <SpotlightSurface
        as="section"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame group p-5 sm:p-6"
      >
        <LoadingSkeleton variant="list" count={5} />
      </SpotlightSurface>
    );
  }

  if (error !== null) {
    return (
      <SpotlightSurface
        as="section"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame group p-5 sm:p-6"
      >
        <ErrorState message={error} onRetry={reload} />
      </SpotlightSurface>
    );
  }

  const summary = data;
  if (summary === null) {
    return (
      <SpotlightSurface
        as="section"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame group p-5 sm:p-6"
      >
        <ErrorState onRetry={reload} />
      </SpotlightSurface>
    );
  }

  // 后端流水无逐行余额字段：只有第 1 页可从当前总分向前倒推；
  // 后续分页缺少更早页面的变动，不能伪造余额。
  const rows = summary.logs.map((log, index) => {
    if (summary.page !== 1) return { ...log, balance: null };
    const priorDelta = summary.logs.slice(0, index)
      .reduce((sum, prior) => sum + prior.delta, 0);
    return { ...log, balance: summary.score - priorDelta };
  });

  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame group relative overflow-hidden p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-[10px] border border-brand-line/70 bg-brand-soft text-brand shadow-card">
            <TrophyIcon className="size-4" />
          </span>
          <div>
            <p className="co-kicker text-brand">积分账本</p>
            <h2 className="co-heading text-[18px] text-ink">声望流水</h2>
          </div>
        </div>
        <p className="flex items-baseline gap-2 rounded-[10px] border border-brand-line/70 bg-highlight-soft/90 px-3.5 py-2 text-[12px] font-medium text-ink-muted shadow-card">
          <span>当前声望</span>
          <span className="co-heading co-number-rise text-[24px] leading-none tabular-nums text-brand-strong">
            {summary.score}
          </span>
        </p>
      </div>

      <OrnateRuleDivider className="mt-4" />

      {rows.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="暂无声望变动"
            description="回答被采纳、内容收到投票都会产生声望流水。"
          />
        </div>
      ) : (
        <>
          {summary.page > 1 ? (
            <p className="mt-3 rounded-[8px] border border-line bg-panel/70 px-3 py-2 text-[12px] text-ink-subtle">
              后续分页无法精确计算逐行余额，余额列显示为 —；当前总分见上方。
            </p>
          ) : null}

          <div className="relative mt-3 overflow-x-auto pl-5">
            {/* 竖向流动光束时间轴轨道 */}
            <span
              aria-hidden="true"
              className="co-timeline-track pointer-events-none absolute bottom-3 left-1.5 top-9 w-[2px] rounded-full bg-brand-line/65"
            />
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-ink-subtle">
                  <th scope="col" className="py-2.5 pr-2 font-black">
                    时间
                  </th>
                  <th scope="col" className="py-2.5 pr-2 font-black">
                    事件
                  </th>
                  <th scope="col" className="py-2.5 text-right font-black">
                    变动
                  </th>
                  <th scope="col" className="py-2.5 text-right font-black">
                    余额
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/80">
                {rows.map((row, index) => (
                  <tr
                    key={`${row.created_at}-${row.ref_type}-${row.ref_id}-${index}`}
                    style={{ "--co-stagger": index } as CSSProperties}
                    className="co-stagger-in group/row transition-colors duration-200 ease-standard hover:bg-highlight-soft/85"
                  >
                    <td className="relative py-3 pr-2 font-mono text-[12px] text-ink-muted">
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[17px] top-1/2 size-2 -translate-y-1/2 rounded-full border border-canvas transition-transform duration-200 ease-pop group-hover/row:scale-125 ${
                          row.delta > 0
                            ? "bg-brand"
                            : row.delta < 0
                              ? "bg-success"
                              : "bg-brand-line"
                        }`}
                      />
                      {timeAgo(row.created_at)}
                    </td>
                    <td className="py-3 pr-2 font-medium text-ink">{row.reason}</td>
                    <td className="py-3 text-right">
                      <DeltaCell delta={row.delta} />
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-ink-muted">
                      {row.balance ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-3">
            <p className="text-[12px] text-ink-subtle">共 {summary.total} 条</p>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={summary.total}
              onChange={setPage}
            />
          </div>
        </>
      )}
    </SpotlightSurface>
  );
}
