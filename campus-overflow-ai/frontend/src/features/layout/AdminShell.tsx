import { Suspense, type ReactNode } from "react";

import { GovernanceAssistantDrawer } from "@/features/admin/GovernanceAssistantDrawer";

import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";

/**
 * 管理端 Shell（页面控件级设计说明 §1.3）：左侧栏 240px + 顶栏（面包屑 + 管理员身份）+ 内容区。
 *
 * bareContent：公开 / 角色中性页面（(student) 路由组）自带 <main> 与内边距，
 * 那里只借管理端的侧栏与顶栏，内容区不再套一层 <main>，避免嵌套主地标与双重留白。
 *
 * 右侧挂治理助手抽屉：收起态是一条竖排导轨（入口常驻、带待审数），展开后占约 1/4 视宽，
 * 内容区随之被压缩而不是被浮层盖住——审核队列里的工单卡片可以直接拖进抽屉。
 */
export function AdminShell({
  children,
  bareContent = false,
}: {
  children: ReactNode;
  bareContent?: boolean;
}) {
  return (
    <div className="flex min-h-screen bg-panel">
      <Suspense fallback={(
        <aside aria-label="管理端导航" className="w-[240px] shrink-0 border-r border-line bg-panel p-4">
          <p className="px-3 pb-3 text-[13px] font-semibold text-ink-subtle">管理端</p>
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
            <main className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-6">{children}</main>
          )}
        </div>
        <GovernanceAssistantDrawer />
      </div>
    </div>
  );
}
