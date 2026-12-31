"use client";

import Link from "next/link";

import { fetchRecentGovernanceEvents } from "@/api/governance";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/shared/components";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

import { AdminOverviewMetrics } from "./AdminOverviewMetrics";

// 快捷入口卡（§4.1）：均对应已开放路由
const QUICK_ENTRIES = [
  { label: "用户治理", description: "检索用户、封禁与解禁", href: "/admin/users" },
  { label: "课程治理", description: "查看与管理全站课程", href: "/admin/courses" },
  { label: "内容治理", description: "审核队列、处置审批与申诉复核", href: "/admin/moderation/cases" },
  { label: "治理助手", description: "与 AI 分析工单，实时查看运行步骤与沙箱", href: "/admin/agent/assistant" },
  { label: "MCP 调用审计", description: "检索外部 MCP 调用与拒绝记录", href: "/admin/agent/mcp" },
  { label: "外部 MCP 接入", description: "查看脱敏配置与高风险调用入口", href: "/admin/agent/mcp/upstream" },
  { label: "工作流技能", description: "编辑、发布、启停与回滚治理路径", href: "/admin/agent/skills" },
  { label: "运行设置", description: "控制计划内只读步骤并行", href: "/admin/agent/settings" },
  { label: "智能助手运行", description: "查看运行记录与调用链", href: "/admin?panel=runs" },
];

// 治理总览（页面控件级设计说明 §4.1）：指标卡一行×5 + 左快捷入口 + 右最近事件流
// 登录与管理员守卫由 src/proxy.ts 服务端完成
export function AdminOverviewView() {
  const eventsState = useAsyncData(() => fetchRecentGovernanceEvents(8), []);
  const events = eventsState.data?.items ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="co-kicker text-brand">管理工作台</p>
          <h2 className="co-display mt-1 text-[clamp(26px,3vw,36px)] text-ink">治理总览</h2>
        </div>
        <p className="max-w-[46ch] text-pretty text-sm leading-relaxed text-ink-subtle">
          选择一项指标查看详情，或在最近事件中追踪处理结果。
        </p>
      </div>

      <AdminOverviewMetrics />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3 co-surface p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h3 className="co-heading text-lg text-ink">快捷入口</h3>
          </div>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_ENTRIES.map((entry) => (
              <li key={entry.href}>
                <Link
                  href={entry.href}
                  className="co-focusable group flex h-full items-center justify-between gap-3 rounded-md border border-line bg-canvas px-4 py-3 transition-colors duration-150 hover:border-brand-line hover:bg-panel"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[14px] font-medium text-ink">{entry.label}</span>
                    <span className="text-[12px] leading-relaxed text-ink-subtle">{entry.description}</span>
                  </span>
                  <span aria-hidden="true" className="font-mono text-[14px] text-ink-subtle transition-transform duration-150 ease-standard motion-safe:group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3 co-surface p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h3 className="co-heading text-lg text-ink">最近事件</h3>
          </div>

          {eventsState.isLoading ? <LoadingSkeleton variant="detail" count={3} /> : null}
          {eventsState.error !== null ? (
            <ErrorState message={eventsState.error} onRetry={eventsState.reload} />
          ) : null}

          {!eventsState.isLoading && eventsState.error === null ? (
            events.length === 0 ? (
              <EmptyState
                embedded
                title="暂无治理事件"
                description="封禁、解禁、工单处置或申诉发生后，脱敏时间线会显示在这里。"
              />
            ) : (
              <ol aria-label="最近治理事件" className="flex flex-col">
                {events.map((event, index) => (
                  <li
                    key={event.id}
                    className="flex min-w-0 gap-3 border-b border-line py-3 last:border-b-0"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-brand ring-4 ring-brand-soft"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p className="text-[14px] font-medium text-ink">{event.title}</p>
                        <time
                          dateTime={event.created_at}
                          className="tabular-nums text-[12px] text-ink-subtle"
                        >
                          {new Date(event.created_at).toLocaleString("zh-CN")}
                        </time>
                      </div>
                      <p className="mt-1 break-words text-[13px] text-ink-muted">
                        {event.summary}
                      </p>
                      {event.trace_id ? (
                        <p
                          className="mt-1 break-all font-mono text-[11px] text-ink-subtle"
                          title={event.trace_id}
                        >
                          追踪号：{event.trace_id}
                        </p>
                      ) : null}
                    </div>
                    <span className="sr-only">第 {index + 1} 条事件</span>
                  </li>
                ))}
              </ol>
            )
          ) : null}
        </section>
      </div>
    </div>
  );
}
