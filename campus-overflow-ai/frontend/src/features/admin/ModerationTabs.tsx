"use client";

// 内容治理模块的子页切换：审核队列 / 审批中心 / 申诉材料共用一个模块头，
// 侧栏只保留一个入口，深链仍然可直接打开对应子页。
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin/moderation/cases", label: "审核队列" },
  { href: "/admin/moderation/approvals", label: "审批中心" },
  { href: "/admin/moderation/appeals", label: "申诉材料" },
] as const;

export function ModerationTabs() {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <div>
        <p className="co-kicker text-brand">管理工作台</p>
        <h1 className="co-heading mt-1 text-[clamp(24px,3vw,32px)] text-ink">内容治理</h1>
        <p className="mt-1 text-[13px] text-ink-muted">
          审核发现、人工审批与申诉复核在同一模块内按子页处理。
        </p>
      </div>
      <nav aria-label="内容治理子页" className="flex flex-wrap gap-1.5">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`co-focusable rounded-md border border-line px-3 py-1.5 text-[13px] font-semibold transition-[border-color,background-color,box-shadow] duration-150 ease-standard ${
                active
                  ? "bg-brand-soft text-brand-strong"
                  : "bg-white text-ink-muted hover:bg-brand-soft hover:text-ink"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
