"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { LayoutGridIcon, SparklesIcon } from "@/shared/components/Icons";

// 教师端顶栏页签（页面控件级设计说明 §1.2）：教师端 / 教学助手 可点击互切。
const TABS = [
  { href: "/teacher", label: "教师端", icon: LayoutGridIcon },
  { href: "/teacher/assistant", label: "教学助手", icon: SparklesIcon },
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
            className={`co-focusable relative flex h-11 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[13px] sm:gap-2 sm:px-3.5 sm:text-[15px] transition-colors duration-150 ease-standard ${
              active ? "bg-brand-soft/80 font-semibold text-brand-strong" : "font-medium text-ink-muted hover:bg-panel hover:text-ink"
            }`}
          >
            <tab.icon className="hidden size-4 min-[360px]:block" />
            {tab.label}
            {active ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-2.5 -bottom-2.5 h-[3px] rounded-full bg-brand"
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
