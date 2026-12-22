import type { ReactNode } from "react";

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
    <div className="co-grid-bg flex min-h-[100dvh] flex-col bg-panel">
      <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-canvas">
        <div className="mx-auto flex h-[68px] w-full max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="hidden h-9 w-9 shrink-0 rotate-[-3deg] items-center justify-center rounded-[6px] border-2 border-ink bg-highlight font-mono text-[11px] font-black tracking-[-0.04em] text-ink shadow-[3px_3px_0_var(--color-brand)] sm:flex"
            >
              CO
            </span>
            <TeacherBackLink />
            <TeacherTopTabs />
          </div>
          <div className="flex items-center gap-3">
            <TeacherUserInfo />
            <LogoutButton />
          </div>
        </div>
      </header>
      {bareContent ? (
        <div className="min-w-0 flex-1">{children}</div>
      ) : (
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 py-7 sm:px-8 lg:py-9">{children}</main>
      )}
    </div>
  );
}
