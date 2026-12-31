"use client";

// 内容治理模块的子页切换：审核队列 / 审批中心 / 申诉材料共用一个模块头，
// 侧栏只保留一个入口，深链仍然可直接打开对应子页。
import Link from "next/link";
import { usePathname } from "next/navigation";

import { OrnateSectionCrest } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

const TABS = [
  { href: "/admin/moderation/cases", label: "审核队列" },
  { href: "/admin/moderation/approvals", label: "审批中心" },
  { href: "/admin/moderation/appeals", label: "申诉材料" },
] as const;

export function ModerationTabs() {
  const pathname = usePathname() ?? "";
  return (
    <SpotlightSurface
      ornateCorners
      className="co-surface co-ornate-frame flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="co-kicker text-brand">管理工作台</p>
          <h1 className="co-display mt-1 text-[clamp(26px,3vw,36px)] text-ink">内容治理</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            审核发现、人工审批与申诉复核在同一模块内按子页处理。
          </p>
        </div>
        <nav aria-label="内容治理子页" className="flex flex-wrap gap-1.5 rounded-lg border border-line/80 bg-panel/75 p-1">
          {TABS.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`co-focusable rounded-md border px-3.5 py-1.5 text-[13px] font-semibold transition-all duration-150 ease-standard ${
                  active
                    ? "co-tab-active border-brand-line bg-brand-soft text-brand-strong shadow-card"
                    : "border-transparent text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <OrnateSectionCrest className="relative z-10" />
    </SpotlightSurface>
  );
}
