import { Suspense, type ReactNode } from "react";

import { AdminMain } from "./AdminMain";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";

/**
 * 管理端 Shell（页面控件级设计说明 §1.3）：深色侧栏 248px + 顶栏（面包屑 + 管理员身份）+ 内容区。
 *
 * bareContent：公开 / 角色中性页面（(student) 路由组）自带 <main> 与内边距，
 * 那里只借管理端的侧栏与顶栏，内容区不再套一层 <main>，避免嵌套主地标与双重留白。
 */
export function AdminShell({
  children,
  bareContent = false,
}: {
  children: ReactNode;
  bareContent?: boolean;
}) {
  return (
    <div className="flex min-h-dvh min-w-0 flex-col bg-canvas lg:flex-row">
      <Suspense fallback={(
        <aside aria-label="管理端导航" className="hidden lg:block w-[248px] shrink-0 border-r border-night-line bg-night p-4">
          <p className="co-kicker px-3 pb-3 text-highlight">管理后台</p>
        </aside>
      )}>
        <AdminSidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar />
          {bareContent ? (
            <div className="min-w-0 flex-1">{children}</div>
          ) : (
            <AdminMain>{children}</AdminMain>
          )}
        </div>
      </div>
    </div>
  );
}
