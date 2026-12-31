"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

import { fetchAdminOverview } from "@/api/governance";
import {
  ArrowRightIcon,
  InboxIcon,
  MessageSquareIcon,
  ScaleIcon,
  ShieldCheckIcon,
  UsersIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { AdminOverview } from "@/shared/types/governance";

interface Metric {
  key: keyof AdminOverview;
  label: string;
  href: string;
  icon: typeof UsersIcon;
  badge: string;
}

const METRICS: Metric[] = [
  {
    key: "users", label: "注册用户", href: "/admin/users",
    icon: UsersIcon, badge: "bg-slate-soft text-slate-ink",
  },
  {
    key: "today_questions", label: "今日新增问题", href: "/",
    icon: MessageSquareIcon, badge: "bg-brand-soft text-brand",
  },
  {
    key: "pending_cases", label: "待审工单", href: "/admin/moderation/cases",
    icon: InboxIcon, badge: "bg-warning-soft text-warning",
  },
  {
    key: "agent_proposed_cases", label: "待审批", href: "/admin/moderation/approvals",
    icon: ShieldCheckIcon, badge: "bg-success-soft text-success",
  },
  {
    key: "pending_appeals", label: "申诉待处理", href: "/admin/moderation/appeals",
    icon: ScaleIcon, badge: "bg-danger-soft text-danger",
  },
];

// 治理总览指标（§4.1）：5 个计数由后端一次聚合返回；失败时统一显示 "-"，不伪造。
export function AdminOverviewMetrics() {
  const [values, setValues] = useState<Partial<Record<keyof AdminOverview, string>>>({});

  useEffect(() => {
    let cancelled = false;

    fetchAdminOverview()
      .then((overview) => {
        if (cancelled) return;
        const next: Partial<Record<keyof AdminOverview, string>> = {};
        for (const metric of METRICS) {
          const val = overview[metric.key];
          next[metric.key] = val != null ? String(val) : "-";
        }
        setValues(next);
      })
      .catch(() => {
        if (cancelled) return;
        const next: Partial<Record<keyof AdminOverview, string>> = {};
        for (const metric of METRICS) next[metric.key] = "-";
        setValues(next);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {METRICS.map((metric, index) => (
        <Link
          key={metric.key}
          href={metric.href}
          style={{ "--co-stagger": index } as CSSProperties}
          className="co-focusable co-stagger-in group min-w-0 rounded-lg transition-[translate] duration-200 motion-safe:hover:-translate-y-0.5 max-sm:last:col-span-2"
        >
          <SpotlightSurface
            ornateCorners
            className="co-surface flex h-full min-w-0 flex-col justify-between gap-4 px-3 py-4 xl:px-4 2xl:p-5 transition-[border-color,box-shadow] duration-300 group-hover:border-brand-line group-hover:shadow-hover"
          >
            <span className="relative z-10 flex items-center justify-between gap-1 text-[13px] font-medium xl:text-sm text-ink-muted">
              {metric.label}
              <ArrowRightIcon className="size-3.5 shrink-0 text-ink-subtle transition-[translate,color] group-hover:text-brand motion-safe:group-hover:translate-x-0.5" />
            </span>
            <span className="relative z-10 flex flex-wrap items-center justify-between gap-1">
              <span className={`[overflow-wrap:anywhere] text-3xl leading-none tracking-tight tabular-nums text-ink xl:text-4xl ${values[metric.key] && values[metric.key] !== "-" ? "font-editorial" : ""}`}>
                {values[metric.key] ?? "-"}
              </span>
              <span className={`grid size-8 shrink-0 place-items-center rounded-md transition-transform duration-300 ease-pop motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6 xl:size-10 ${metric.badge}`}>
                <metric.icon className="size-5" />
              </span>
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-x-5 bottom-0 h-0.5 origin-left scale-x-0 rounded-full bg-linear-to-r from-brand via-pop-orange to-brand-line shadow-[0_0_8px_var(--color-brand-line)] transition-transform duration-500 ease-pop group-hover:scale-x-100 group-focus-visible:scale-x-100"
            />
          </SpotlightSurface>
        </Link>
      ))}
    </div>
  );
}
