import Link from "next/link";

import { BookMark } from "./BookMark";

export function ForbiddenNotice() {
  return (
    <main className="co-grid-bg flex min-h-dvh items-center justify-center bg-canvas px-5 py-12">
      <section className="co-surface w-full max-w-[640px] p-6 sm:p-12">
        <div className="co-editorial-rule flex items-center justify-between gap-3 pb-5 text-sm font-medium">
          <span className="flex items-center gap-2">
            <BookMark className="h-5 w-6" />
            CampusOverflow
          </span>
          <span className="text-ink-subtle">访问受限</span>
        </div>
        <p className="mt-8 font-mono text-[clamp(72px,14vw,112px)] leading-none tracking-tight text-brand">
          403
        </p>
        <h1 className="co-display mt-4 text-balance text-xl sm:text-3xl">
          你当前的角色没有访问权限
        </h1>
        <p className="mt-3 text-sm leading-7 text-ink-muted">
          请切换到有权限的账号，或返回问题广场。如果你认为这是误判，请联系课程管理员。
        </p>
        <div className="mt-8 flex flex-wrap gap-3 text-sm font-medium">
          <Link
            href="/"
            className="co-focusable rounded-md bg-brand px-4 py-2.5 text-white transition-colors hover:bg-brand-strong"
          >
            回到问题广场
          </Link>
          <Link
            href="/auth/login"
            className="co-focusable rounded-md border border-line px-4 py-2.5 text-ink-muted transition-colors hover:bg-panel"
          >
            切换账号
          </Link>
        </div>
      </section>
    </main>
  );
}
