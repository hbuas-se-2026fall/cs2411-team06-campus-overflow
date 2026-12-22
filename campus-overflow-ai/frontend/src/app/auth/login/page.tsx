import { redirect } from "next/navigation";

import { AuthShell } from "@/features/auth/AuthShell";
import { LoginForm } from "@/features/auth/LoginForm";
import { homePathForRole } from "@/shared/utils/access-policy";
import { getServerMe } from "@/shared/utils/server-auth";

export const metadata = { title: "登录 · CampusOverflow" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; registered?: string }>;
}) {
  // 已登录不再停留在登录页：用后端验签后的身份按角色送回对应端首页
  const me = await getServerMe();
  if (me) redirect(homePathForRole(me.role));

  const { returnTo, registered } = await searchParams;

  return (
    <AuthShell>
      <div className="flex w-full flex-col gap-4">
        {registered ? (
          <p className="rounded-[12px] border-2 border-success bg-success-soft px-4 py-3 text-[13px] font-medium text-success-ink">
            注册成功，请使用新账号登录。
          </p>
        ) : null}
        <LoginForm returnTo={returnTo} />
      </div>
    </AuthShell>
  );
}
