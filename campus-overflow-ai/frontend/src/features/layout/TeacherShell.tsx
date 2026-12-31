import type { ReactNode } from "react";

import { BookMark } from "@/shared/components/BookMark";
import { PageAtmosphereBackdrop } from "@/shared/components/EditorialArt";

import { TeacherBackLink } from "./TeacherBackLink";
import { TeacherTopTabs } from "./TeacherTopTabs";
import { TeacherUserInfo } from "./TeacherUserInfo";
import { LogoutButton } from "./LogoutButton";

/**
 * 教师端 Shell（页面控件级设计说明 §1.2）：顶栏 + 内容区，无左侧栏（页内 Tab 承载）。
 *
 * bareContent：公开 / 角色中性页面（(student) 路由组）自带 <main> 与内边距，
 * 那里只借教师端顶栏，内容区不再套一层 <main>，避免嵌套主地标与双重留白。
 */
export function TeacherShell({
  children,
  bareContent = false,
}: {
  children: ReactNode;
  bareContent?: boolean;
}) {
  return (
    <div className="co-grid-bg relative flex min-h-dvh min-w-0 flex-col bg-canvas">
      <PageAtmosphereBackdrop variant="teacher" />
      <header className="sticky top-0 z-40 h-16 border-b border-line/90 bg-canvas/90 text-ink shadow-[0_2px_12px_-6px_var(--color-line)] backdrop-blur-xl">
        <div className="mx-auto flex h-full w-full max-w-[1320px] items-center justify-between gap-1 px-3 sm:px-8">
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <BookMark className="hidden h-7 w-8 sm:block" />
            <TeacherBackLink />
            <TeacherTopTabs />
          </div>
          <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-4">
            <TeacherUserInfo />
            <LogoutButton />
          </div>
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-brand-line/80 to-transparent"
        />
      </header>
      {bareContent ? (
        <div className="relative z-10 min-w-0 flex-1">{children}</div>
      ) : (
        <main className="relative z-10 mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 py-6 sm:px-8 lg:py-9">{children}</main>
      )}
    </div>
  );
}
