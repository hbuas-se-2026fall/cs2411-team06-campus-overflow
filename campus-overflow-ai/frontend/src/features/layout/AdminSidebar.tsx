"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

// 管理端侧栏菜单（页面控件级设计说明 §1.3）：菜单项即路由入口
export interface AdminMenuItem {
  key: string;
  label: string;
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
  { key: "agent-mcp-calls", label: "MCP 调用与接入", href: "/admin/agent/mcp" },
  { key: "agent-skills", label: "工作流 Skill", href: "/admin/agent/skills" },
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

  return (
    <aside aria-label="管理端导航" className="w-[248px] shrink-0 border-r-[3px] border-ink bg-night text-night-ink">
      <div className="sticky top-0 flex h-[100dvh] flex-col gap-1 overflow-y-auto p-4">
        <div className="mb-5 flex items-center gap-2.5 px-2 pt-1">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 rotate-[-3deg] items-center justify-center rounded-[6px] border-2 border-ink bg-highlight font-mono text-[11px] font-black tracking-[-0.04em] text-night shadow-[3px_3px_0_var(--color-brand)]"
          >
            CO
          </span>
          <div className="min-w-0">
            <p className="co-kicker text-highlight">Admin Console</p>
            <p className="text-[14px] font-black tracking-[-0.02em] text-night-ink">管理端</p>
          </div>
        </div>

        <p className="px-3 pb-2 font-mono text-[10px] font-bold tracking-[0.18em] text-night-muted">WORKSPACE</p>
        <nav aria-label="管理端菜单" className="flex flex-col gap-1.5">
          {ADMIN_MENU_ITEMS.map((item) => {
            const isActive = active?.key === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`co-focusable-dark relative flex items-center rounded-[6px] border-2 px-3 py-2.5 text-[13.5px] font-bold transition-[background-color,color,transform,box-shadow] duration-150 ease-standard ${
                  isActive
                    ? "border-ink bg-highlight font-black text-night shadow-[3px_3px_0_var(--color-pop-orange)]"
                    : "border-transparent text-night-muted hover:translate-x-0.5 hover:border-night-line hover:bg-night-soft hover:text-night-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-[8px] border-2 border-night-line bg-night-soft p-3 shadow-[3px_3px_0_var(--color-brand)]">
          <p className="co-kicker text-highlight">CampusOverflow</p>
          <p className="mt-1 text-[11px] font-medium leading-relaxed text-night-muted">
            治理、审批与运行控制台。所有高危动作都需人工确认。
          </p>
        </div>
      </div>
    </aside>
  );
}
