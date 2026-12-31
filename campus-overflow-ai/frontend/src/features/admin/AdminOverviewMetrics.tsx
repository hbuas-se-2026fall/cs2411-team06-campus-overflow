"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { fetchAdminOverview } from "@/api/governance";
import type { AdminOverview } from "@/shared/types/governance";

interface Metric {
  key: keyof AdminOverview;
  label: string;
  href: string;
}

const METRICS: Metric[] = [
  { key: "users", label: "注册用户", href: "/admin/users" },
  { key: "today_questions", label: "今日新增问题", href: "/" },
  { key: "pending_cases", label: "待审工单", href: "/admin/moderation/cases" },
  { key: "agent_proposed_cases", label: "待审批", href: "/admin/moderation/approvals" },
  { key: "pending_appeals", label: "申诉待处理", href: "/admin/moderation/appeals" },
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
      {METRICS.map((metric) => (
        <Link
          key={metric.key}
          href={metric.href}
          className="co-focusable co-surface group flex min-w-0 flex-col justify-between gap-4 p-4 transition-[border-color,box-shadow] duration-150 hover:border-brand-line hover:shadow-hover max-sm:last:col-span-2 xl:p-5"
        >
          <span className="flex items-center justify-between gap-1 text-sm font-medium text-ink-muted">
            {metric.label}
            <span aria-hidden="true" className="text-ink-subtle transition-colors group-hover:text-brand">→</span>
          </span>
          <span className="font-editorial text-3xl font-medium leading-none tracking-tight text-ink tabular-nums sm:text-4xl">
            {values[metric.key] ?? "-"}
          </span>
        </Link>
      ))}
    </div>
  );
}
