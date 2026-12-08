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
  { label: "审核队列", description: "处理人工举报与 AI 发起的工单", href: "/admin/moderation/cases" },
  { label: "审批中心", description: "确认或驳回处置工单", href: "/admin/moderation/approvals" },
  { label: "Agent Loop 治理", description: "查看治理闭环、dry-run 与隔离沙箱", href: "/admin/agent" },
  { label: "MCP 调用审计", description: "检索外部 MCP 调用与拒绝记录", href: "/admin/agent/mcp" },
  { label: "外部 MCP 接入", description: "查看脱敏配置与高风险调用入口", href: "/admin/agent/mcp/upstream" },
  { label: "工作流 Skill", description: "编辑、发布、启停与回滚治理路径", href: "/admin/agent/skills" },
  { label: "运行设置", description: "控制计划内只读步骤并行", href: "/admin/agent/settings" },
  { label: "Agent 运行", description: "查看运行记录与调用链", href: "/admin?panel=runs" },
];

// 治理总览（页面控件级设计说明 §4.1）：指标卡一行×5 + 左快捷入口 + 右最近事件流
// 登录与管理员守卫由 src/proxy.ts 服务端完成
export function AdminOverviewView() {
  const eventsState = useAsyncData(() => fetchRecentGovernanceEvents(8), []);
  const events = eventsState.data?.items ?? [];

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-[22px] font-semibold text-ink">治理总览</h2>

      <AdminOverviewMetrics />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4">
          <h3 className="text-[16px] font-semibold text-ink">快捷入口</h3>
          <ul className="flex flex-col gap-2">
            {QUICK_ENTRIES.map((entry) => (
              <li key={entry.href}>
                <Link
                  href={entry.href}
                  className="co-focusable flex items-center justify-between gap-3 rounded-md border border-line bg-canvas px-4 py-3 transition-colors duration-150 ease-standard hover:border-brand-line"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-medium text-ink">{entry.label}</span>
                    <span className="text-[12px] text-ink-subtle">{entry.description}</span>
                  </span>
                  <span aria-hidden="true" className="text-[16px] text-ink-subtle">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4">
          <h3 className="text-[16px] font-semibold text-ink">最近事件</h3>

          {eventsState.isLoading ? <LoadingSkeleton variant="detail" count={3} /> : null}
          {eventsState.error !== null ? (
            <ErrorState message={eventsState.error} onRetry={eventsState.reload} />
          ) : null}

          {!eventsState.isLoading && eventsState.error === null ? (
            events.length === 0 ? (
              <EmptyState
                title="暂无治理事件"
                description="封禁、解禁、工单处置或申诉发生后，脱敏时间线会显示在这里。"
              />
            ) : (
              <ol aria-label="最近治理事件" className="flex flex-col">
                {events.map((event, index) => (
                  <li
                    key={event.id}
                    className="flex min-w-0 gap-3 border-b border-line-subtle py-3 last:border-b-0"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p className="text-[14px] font-medium text-ink">{event.title}</p>
                        <time
                          dateTime={event.created_at}
                          className="text-[12px] text-ink-subtle"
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
                          trace: {event.trace_id}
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
