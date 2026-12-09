import { USER_ROLE, type UserRole } from "@/shared/constants/domain";

// 公开 / 角色中性页面（问题广场、课程、榜单、个人中心、通知、提问…）该套哪一副外壳
export type ShellKind = "admin" | "teacher" | "student";

/**
 * 按服务端验签后的身份决定外壳，不做任何端口/来源猜测：
 * - 管理员 → 管理端 Shell（左侧治理导航常驻，任何页面都不会掉回学生端）
 * - 教师   → 教师端 Shell
 * - 游客 / 学生（含认证研究生助教） → 学生端顶栏
 *
 * 认证研究生助教的后端角色仍是 student，因此继续用学生端顶栏；
 * 其教师视图由 /teacher 路由组内的 TeacherShell 承载，那里已有「返回学生端」入口。
 */
export function shellKindFor(role: UserRole | null | undefined): ShellKind {
  if (role === USER_ROLE.admin) return "admin";
  if (role === USER_ROLE.teacher) return "teacher";
  return "student";
}
