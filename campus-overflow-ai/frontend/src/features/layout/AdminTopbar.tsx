"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { UserLine } from "@/shared/components/UserLine";
import { useSessionStore } from "@/shared/stores/session-store";

import { activeAdminMenuItem } from "./AdminSidebar";
import { LogoutButton } from "./LogoutButton";

// 管理端身份也会落在公开 / 角色中性页面（广场、课程、个人中心、通知…）上，
// 这些路径不在管理端菜单里，activeAdminMenuItem 返回 null，需要一份兜底面包屑，
// 否则顶栏会一律显示「治理总览」，与页面内容不符。
const PUBLIC_PAGE_LABELS: ReadonlyArray<{ prefix: string; label: string }> = [
  { prefix: "/action-result", label: "操作结果" },
  { prefix: "/assistant-certifications", label: "助教认证" },
  { prefix: "/assistant", label: "教学助手" },
  { prefix: "/appeals", label: "申诉" },
  { prefix: "/courses", label: "课程" },
  { prefix: "/me", label: "个人中心" },
  { prefix: "/notifications", label: "通知" },
  { prefix: "/questions", label: "问题" },
  { prefix: "/rankings", label: "榜单" },
  { prefix: "/search", label: "搜索" },
  { prefix: "/tags", label: "标签" },
  { prefix: "/users", label: "用户主页" },
];

/** 管理端顶栏当前页名：优先取管理端菜单项，其次取公开页兜底名，根路径即问题广场。 */
export function pageLabelFor(pathname: string): string {
  const hit = PUBLIC_PAGE_LABELS.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`),
  );
  if (hit) return hit.label;
  return pathname === "/" ? "问题广场" : "治理总览";
}

// 管理端顶栏：面包屑（当前菜单名）+ 管理员身份（Avatar + 昵称，§1.3）
export function AdminTopbar() {
  const pathname = usePathname();
  const me = useSessionStore((state) => state.me);
  const status = useSessionStore((state) => state.status);
  const loadMe = useSessionStore((state) => state.loadMe);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const current = activeAdminMenuItem(pathname);

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-line/90 bg-canvas/90 text-ink shadow-[0_2px_12px_-6px_var(--color-line)] backdrop-blur-xl">
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-8 lg:px-10">
        <nav aria-label="当前菜单" className="flex min-w-0 items-center gap-2.5 text-[13px]">
          <span className="co-kicker hidden shrink-0 items-center gap-2 text-ink-muted before:size-1.5 before:rounded-full before:bg-pop-orange sm:flex">管理端</span>
          <span aria-hidden="true" className="hidden size-1.5 -rotate-45 border-b border-r border-ink-subtle/70 sm:block" />
          <span aria-current="page" className="truncate text-[13px] font-semibold sm:text-sm text-ink">
            {current?.label ?? pageLabelFor(pathname)}
          </span>
        </nav>
        {status === "authed" && me ? (
          <div className="flex min-w-0 max-w-[64%] items-center gap-1.5 sm:gap-4">
            <UserLine
              className="py-1 [&>:first-child]:ring-2 [&>:first-child]:ring-highlight max-sm:[&>span:last-child]:sr-only"
              userId={me.id}
              nickname={me.username}
              role={me.role}
              avatarSrc={me.avatar_url ?? undefined}
            />
            <LogoutButton />
          </div>
        ) : null}
      </div>
    </header>
  );
}
