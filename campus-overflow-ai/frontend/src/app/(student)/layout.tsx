import type { ReactNode } from "react";

import { AdminShell } from "@/features/layout/AdminShell";
import { TeacherShell } from "@/features/layout/TeacherShell";
import { TopNav } from "@/features/layout/TopNav";
import { shellKindFor } from "@/features/layout/shell-kind";
import { PageAtmosphereBackdrop } from "@/shared/components/EditorialArt";
import { getServerMe } from "@/shared/utils/server-auth";

// 公开 / 角色中性页面的共享布局（route group 不改变 URL）：
// /teacher、/admin、/auth、/api 不在本组内，各自使用独立布局。
//
// 外壳按登录身份切换（此前恒为学生端顶栏）：管理员从任何入口进来都保持管理端左栏，
// 教师保持教师端顶栏，游客与学生在学生端顶栏。身份来自服务端 /api/users/me 验签，
// 不读 JWT 内容、不按端口猜测，伪造 Cookie 只会退回学生端外壳。
//
// 各页面自带 <main> 与内边距，所以外壳这里只借导航，传 bareContent 不再套一层 <main>。
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const me = await getServerMe();

  const kind = shellKindFor(me?.role);
  if (kind === "admin") return <AdminShell bareContent>{children}</AdminShell>;
  if (kind === "teacher") return <TeacherShell bareContent>{children}</TeacherShell>;

  return (
    <div className="co-grid-bg relative flex min-h-[100dvh] flex-col bg-canvas">
      <PageAtmosphereBackdrop variant="student" />
      <TopNav />
      <div className="relative z-10 flex-1">{children}</div>
    </div>
  );
}
