"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 教师端顶栏页签（页面控件级设计说明 §1.2）：教师端 / 教学助手 可点击互切。
const TABS = [
  { href: "/teacher", label: "教师端" },
  { href: "/teacher/assistant", label: "教学助手" },
] as const;

export function teacherTopTabActive(href: string, pathname: string): boolean {
  // 前缀相近但不属于目标区的路径不误判（如 /teachers-help、/teacher/assistant-x）
  const inAssistant =
    pathname === "/teacher/assistant" || pathname.startsWith("/teacher/assistant/");
  if (href === "/teacher/assistant") return inAssistant;
  return (pathname === "/teacher" || pathname.startsWith("/teacher/")) && !inAssistant;
}

export function TeacherTopTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="教师端页签" className="flex items-end gap-1">
      {TABS.map((tab) => {
        const active = teacherTopTabActive(tab.href, pathname);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`co-focusable relative flex h-11 cursor-pointer items-center whitespace-nowrap rounded-md px-1.5 font-editorial text-sm sm:px-3.5 sm:text-base transition-colors duration-150 ease-standard ${
              active ? "bg-panel font-semibold text-brand" : "font-medium text-ink-muted hover:bg-panel hover:text-ink"
            }`}
          >
            {tab.label}
            {active ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-brand"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
