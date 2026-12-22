import Link from "next/link";

/** 无权限提示（角色不匹配时的满屏海报：粗黑底 + 电光蓝块 + 酸性黄 403） */
export function ForbiddenNotice() {
  return (
    <main className="co-grid-dark relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-night px-6 py-12 text-center text-night-ink">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-2.5 bg-highlight" />
      <span aria-hidden="true" className="absolute -left-20 top-16 h-44 w-44 rotate-12 border-2 border-ink bg-brand" />
      <span aria-hidden="true" className="absolute -right-14 bottom-16 h-52 w-52 rounded-full border-2 border-ink bg-pop-orange" />
      <span aria-hidden="true" className="co-stripe absolute bottom-0 left-0 right-0 h-4 opacity-90" />

      <div className="co-kinetic-mask relative">
        <p className="co-display co-glitch co-kinetic-line text-[clamp(120px,24vw,260px)] leading-none text-highlight">
          403
        </p>
      </div>
      <div className="co-kinetic-mask relative mt-3">
        <h1 className="co-kinetic-line co-delay-1 bg-highlight px-5 py-2 text-[24px] font-black tracking-[-0.02em] text-ink shadow-[6px_6px_0_var(--color-brand)] sm:text-[34px]">
          你当前的角色没有访问权限
        </h1>
      </div>
      <p className="co-kinetic-side co-delay-2 relative mt-6 max-w-[44ch] text-[14px] font-medium leading-relaxed text-night-muted">
        这个页面属于其他端（学生端 / 教师端 / 管理端）。如果你认为这是误判，请联系课程管理员。
      </p>
      <div className="co-kinetic-side co-delay-3 relative mt-8 flex flex-wrap justify-center gap-4">
        <Link
          href="/"
          className="co-focusable-dark rounded-[8px] border-2 border-ink bg-highlight px-5 py-2.5 text-[14px] font-black text-ink shadow-[5px_5px_0_var(--color-brand)] transition-transform duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 active:shadow-none"
        >
          回到问题广场
        </Link>
        <Link
          href="/auth/login"
          className="co-focusable-dark rounded-[8px] border-2 border-night-ink bg-night-soft px-5 py-2.5 text-[14px] font-black text-night-ink shadow-[5px_5px_0_var(--color-pop-orange)] transition-transform duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight hover:text-ink active:translate-x-0 active:translate-y-0 active:shadow-none"
        >
          切换账号
        </Link>
      </div>
    </main>
  );
}
