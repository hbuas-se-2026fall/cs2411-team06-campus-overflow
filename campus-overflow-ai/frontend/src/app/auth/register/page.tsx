import { redirect } from "next/navigation";

import { AuthShell } from "@/features/auth/AuthShell";
import { RegisterForm } from "@/features/auth/RegisterForm";
import { homePathForRole } from "@/shared/utils/access-policy";
import { getServerMe } from "@/shared/utils/server-auth";

export const metadata = { title: "注册 · CampusOverflow" };

export default async function RegisterPage() {
  // 已登录不再停留在注册页：用后端验签后的身份按角色送回对应端首页
  const me = await getServerMe();
  if (me) redirect(homePathForRole(me.role));

  return (
    <AuthShell>
      <RegisterForm />
    </AuthShell>
  );
}
