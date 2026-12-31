"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { BookMark } from "@/shared/components/BookMark";

// 管理端侧栏菜单（页面控件级设计说明 §1.3）：菜单项即路由入口
export interface AdminMenuItem {
  key: string;
  label: string;
  ariaLabel?: string;
  href: string;
  panel?: "assistant" | "runs";
}

export const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  { key: "overview", label: "治理总览", href: "/admin" },
  { key: "users", label: "用户管理", href: "/admin/users" },
  { key: "courses", label: "课程管理", href: "/admin/courses" },
  { key: "assistant-certifications", label: "助教认证", href: "/admin/assistant-certifications" },
  // 审核队列 / 审批中心 / 申诉材料是同一模块的子页，用顶部标签切换
  { key: "moderation", label: "内容治理", href: "/admin/moderation" },
  // 沿用辅助技术已使用的协议和技能名称。
  {
    key: "agent-mcp-calls",
    label: "工具调用与接入",
    ariaLabel: "MCP 调用与接入",
    href: "/admin/agent/mcp",
  },
  { key: "agent-skills", label: "工作流技能", ariaLabel: "工作流 Skill", href: "/admin/agent/skills" },
  { key: "agent-settings", label: "运行设置", href: "/admin/agent/settings" },
  // 治理助手是独立模块：页面内自带右侧工单报告面板
  { key: "agent-assistant", label: "治理助手", href: "/admin/agent/assistant" },
];

// 嵌套路径命中多条时取最长前缀（如 /admin/moderation/cases 优先于 /admin）
export function activeAdminMenuItem(
  pathname: string,
  panel: string | null = null,
): AdminMenuItem | null {
  const hits = ADMIN_MENU_ITEMS.filter(
    (item) => {
      if (item.panel) {
        if (pathname === "/admin") return panel === item.panel;
        return item.panel === "assistant"
          ? pathname.startsWith("/admin/agent/assistant")
          : pathname.startsWith("/admin/agent/runs");
      }
      if (pathname === "/admin" && (panel || item.key !== "overview")) return false;
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    },
  );
  return hits.sort((a, b) => b.href.length - a.href.length)[0] ?? null;
}

export function AdminSidebar() {
  const pathname = usePathname();
  const panel = useSearchParams().get("panel");
  const active = activeAdminMenuItem(pathname, panel);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <aside
      aria-label="管理端导航"
      className="min-w-0 shrink-0 border-night-line bg-night text-night-ink lg:w-[248px] lg:border-r"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
    >
      <button
        ref={toggle}
        type="button"
        className="co-focusable-dark flex min-h-12 w-full items-center justify-between px-4 text-sm font-medium lg:hidden"
        aria-controls="admin-links"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>管理端菜单</span>
        <span className="text-highlight">{open ? "收起 −" : "展开 ＋"}</span>
      </button>
      <div
        id="admin-links"
        className={`${open ? "flex" : "hidden"} max-h-[70dvh] flex-col gap-1 overflow-y-auto p-4 lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:max-h-none`}
      >
        <div className="mb-5 hidden items-center gap-3 border-b border-night-line px-3 pb-5 pt-2 lg:flex">
          <BookMark />
          <div className="min-w-0">
            <p className="font-editorial text-lg font-semibold tracking-tight">CampusOverflow</p>
            <p className="mt-1 text-xs text-night-muted">管理后台</p>
          </div>
        </div>
        <p className="co-kicker hidden px-3 pb-2 text-night-muted lg:block">工作台</p>
        <nav aria-label="管理端菜单" className="flex flex-col gap-1.5">
          {ADMIN_MENU_ITEMS.map((item) => {
            const isActive = active?.key === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-label={item.ariaLabel}
                onClick={() => setOpen(false)}
                aria-current={isActive ? "page" : undefined}
                className={`co-focusable-dark relative flex items-center rounded-md px-3 py-2.5 text-sm transition-colors duration-150 ${
                  isActive
                    ? "bg-night-soft font-semibold text-night-ink before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-pop-orange"
                    : "text-night-muted hover:bg-night-soft hover:text-night-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <p className="mt-auto hidden border-t border-night-line px-3 pt-4 text-xs leading-relaxed text-night-muted lg:block">
          高风险操作须经人工确认。
        </p>
      </div>
    </aside>
  );
}
