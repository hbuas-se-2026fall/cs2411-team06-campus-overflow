"use client";

import Link from "next/link";
import type { CSSProperties } from "react";

import { fetchRecentGovernanceEvents } from "@/api/governance";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "@/shared/components";
import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  ClockIcon,
  CompassIcon,
  LayersIcon,
  ShieldCheckIcon,
  SlidersIcon,
  TerminalIcon,
  UsersIcon,
} from "@/shared/components/Icons";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

import { AdminOverviewMetrics } from "./AdminOverviewMetrics";

// 快捷入口卡（§4.1）：均对应已开放路由
const QUICK_ENTRIES = [
  { icon: UsersIcon, label: "用户治理", description: "检索用户、封禁与解禁", href: "/admin/users" },
  { icon: BookOpenIcon, label: "课程治理", description: "查看与管理全站课程", href: "/admin/courses" },
  { icon: ShieldCheckIcon, label: "内容治理", description: "审核队列、处置审批与申诉复核", href: "/admin/moderation/cases" },
  { icon: BotIcon, label: "治理助手", description: "与 AI 分析工单，实时查看运行步骤与沙箱", href: "/admin/agent/assistant" },
  { icon: TerminalIcon, label: "MCP 调用审计", description: "检索外部 MCP 调用与拒绝记录", href: "/admin/agent/mcp" },
  { icon: CompassIcon, label: "外部 MCP 接入", description: "查看脱敏配置与高风险调用入口", href: "/admin/agent/mcp/upstream" },
  { icon: LayersIcon, label: "工作流技能", description: "编辑、发布、启停与回滚治理路径", href: "/admin/agent/skills" },
  { icon: SlidersIcon, label: "运行设置", description: "控制计划内只读步骤并行", href: "/admin/agent/settings" },
  { icon: ClockIcon, label: "智能助手运行", description: "查看运行记录与调用链", href: "/admin?panel=runs" },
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
        <p className="max-w-[46ch] text-balance text-sm leading-relaxed text-ink-subtle">
          选择一项指标查看详情，或在最近事件中追踪处理结果。
        </p>
      </div>

      <AdminOverviewMetrics />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3 co-surface p-4 sm:p-5">
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h3 className="co-heading text-lg text-ink">快捷入口</h3>
          </div>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2">
            {QUICK_ENTRIES.map((entry, index) => (
              <li
                key={entry.href}
                style={{ "--co-stagger": index } as CSSProperties}
                className="co-stagger-in sm:max-md:last:odd:col-span-2 lg:last:odd:col-span-2"
              >
                <Link
                  href={entry.href}
                  className="co-focusable group flex h-full items-center gap-3 rounded-lg border border-line/80 bg-canvas/60 p-3 transition-[border-color,box-shadow] duration-200 hover:border-brand-line hover:shadow-card"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-panel text-ink-muted transition-[background-color,color,rotate,scale] duration-300 ease-pop motion-safe:group-hover:-rotate-6 motion-safe:group-hover:scale-105 group-hover:bg-brand-soft group-hover:text-brand group-focus-visible:bg-brand-soft group-focus-visible:text-brand">
                    <entry.icon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="co-heading text-sm text-ink">{entry.label}</span>
                    <span className="text-balance text-xs leading-relaxed text-ink-subtle">{entry.description}</span>
                  </span>
                  <ArrowRightIcon className="size-4 shrink-0 text-ink-subtle transition-[translate,color] duration-300 ease-pop group-hover:text-brand motion-safe:group-hover:translate-x-1" />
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
              <ol aria-label="最近治理事件" className="relative flex flex-col">
                <span
                  aria-hidden="true"
                  className="co-timeline-track pointer-events-none absolute bottom-4 left-[7.5px] top-3 w-0.5 rounded-full bg-line"
                />
                {events.map((event, index) => (
                  <li
                    key={event.id}
                    style={{ "--co-stagger": index } as CSSProperties}
                    className="co-stagger-in relative flex min-w-0 gap-3 pb-6 pl-1 last:pb-0"
                  >
                    <span
                      aria-hidden="true"
                      className={`relative z-10 mt-2 size-2 shrink-0 rounded-full bg-brand ring-4 ring-brand-soft ${
                        index === 0 ? "co-pulse-ring text-brand" : "co-star-pulse"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                        <p className="co-heading text-sm text-ink [overflow-wrap:anywhere]">{event.title}</p>
                        <time
                          dateTime={event.created_at}
                          className="rounded-full bg-panel px-2.5 py-1 text-[11px] tabular-nums text-ink-muted"
                        >
                          {new Date(event.created_at).toLocaleString("zh-CN")}
                        </time>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted [overflow-wrap:anywhere]">
                        {event.summary}
                      </p>
                      {event.trace_id ? (
                        <p
                          className="mt-2 w-fit max-w-full break-all rounded-md border border-slate-accent/15 bg-slate-soft px-2 py-0.5 font-mono text-[11px] text-slate-ink"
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
