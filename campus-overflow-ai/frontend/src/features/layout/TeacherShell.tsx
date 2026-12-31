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
    <div className="flex min-h-dvh min-w-0 flex-col bg-canvas">
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[68px] flex-wrap py-2 w-full max-w-[1320px] items-center justify-between gap-1 px-3 sm:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-1 sm:gap-3">
            <span aria-hidden="true" className="co-bookmark hidden text-brand sm:inline-flex" />
            <TeacherBackLink />
            <TeacherTopTabs />
          </div>
          <div className="ml-auto flex min-w-0 max-w-full items-center gap-3 sm:gap-4">
            <TeacherUserInfo />
            <LogoutButton />
          </div>
        </div>
      </header>
      {bareContent ? (
        <div className="min-w-0 flex-1">{children}</div>
      ) : (
        <main className="mx-auto w-full min-w-0 max-w-[1320px] flex-1 px-4 py-6 sm:px-8 lg:py-9">{children}</main>
      )}
    </div>
  );
}
