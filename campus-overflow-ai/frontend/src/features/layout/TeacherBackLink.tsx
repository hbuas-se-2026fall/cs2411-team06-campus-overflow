"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { USER_ROLE, type UserRole } from "@/shared/constants/domain";
import { useSessionStore } from "@/shared/stores/session-store";
import { isGraduateAssistant } from "@/shared/utils/assistant";

// 教师壳的返回入口：谁进来、从哪进来，决定回哪去。
export interface ShellReturnNav {
  label: string;
  href: string;
}

/**
 * 教师壳返回目标（ADR-017 之后的版本）：
 * - 认证研究生助教 → 学生身份进来，回学生端；
 * - 教师 → 教师壳也承载公开页（问题广场、个人中心、通知…），那里需要回教师工作台的入口；
 *   已经站在 /teacher/** 时自身即工作台，不再重复给入口；
 * - 管理员 → 不进教师端（ADR-017 由服务端 layout 拦到 /403），公开页走管理端外壳，故无返回项；
 * - 未登录 → 无返回项。
 */
export function shellReturnNavFor(
  role: UserRole | null | undefined,
  isAssistant: boolean,
  pathname: string,
): ShellReturnNav | null {
  if (isAssistant) return { label: "← 返回学生端", href: "/" };

  if (role === USER_ROLE.teacher) {
    const inTeacherArea = pathname === "/teacher" || pathname.startsWith("/teacher/");
    if (inTeacherArea) return null;
    return { label: "← 返回教师端", href: "/teacher" };
  }

  return null;
}

export function TeacherBackLink() {
  const me = useSessionStore((state) => state.me);
  const assistantCourseIds = useSessionStore((state) => state.assistantCourseIds);
  const pathname = usePathname();

  const nav = shellReturnNavFor(
    me?.role,
    me !== null && isGraduateAssistant(me, assistantCourseIds),
    pathname,
  );
  if (nav === null) return null;

  return (
    <>
      <Link
        href={nav.href}
        className="co-focusable shrink-0 rounded-md px-2 py-2 text-[13px] text-ink-muted transition-colors duration-150 ease-standard hover:bg-brand-soft hover:text-brand"
      >
        <span aria-hidden="true" className="sm:hidden">←</span>
        <span className="max-sm:sr-only">{nav.label}</span>
      </Link>
      <span aria-hidden="true" className="h-4 w-px shrink-0 bg-line" />
    </>
  );
}
