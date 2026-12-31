"use client";

// 内容区容器：绝大多数管理页用居中最大宽度；治理助手是整页工作台（会话 / 对话 / 工单三栏），
// 需要去掉居中与内边距，否则右侧工单面板会被顶出可视区。
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** 整页铺满的路由：新增页面时在这里显式登记。 */
const FULL_BLEED_ROUTES = ["/admin/agent/assistant"];

export function AdminMain({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const fullBleed = FULL_BLEED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  if (fullBleed) {
    return <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>;
  }
  return (
    <main className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-9">
      {children}
    </main>
  );
}
