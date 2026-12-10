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
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div>
        <h1 className="text-[20px] font-semibold text-ink">内容治理</h1>
        <p className="mt-1 text-[12px] text-ink-subtle">
          审核发现、人工审批与申诉复核在同一模块内按子页处理。
        </p>
      </div>
      <nav aria-label="内容治理子页" className="flex flex-wrap gap-1">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`co-focusable rounded-md px-3 py-1.5 text-[13px] transition-colors duration-150 ease-standard ${
                active
                  ? "bg-brand font-medium text-white"
                  : "border border-line bg-canvas text-ink-muted hover:border-brand/30 hover:text-ink"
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
