import type { ReactNode } from "react";

/** 登录 / 注册共用的新粗野主义分屏：左侧动态字体海报，右侧表单。 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-[100dvh] bg-canvas lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      <section className="co-grid-dark relative hidden overflow-hidden bg-night p-10 text-night-ink lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div aria-hidden="true" className="co-noise absolute inset-0 opacity-50" />
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-2.5 bg-highlight" />
        <span
          aria-hidden="true"
          className="absolute -right-12 top-24 h-44 w-44 rotate-12 border-2 border-ink bg-brand shadow-[8px_8px_0_var(--color-ink)]"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-20 -left-12 h-52 w-52 rounded-full border-2 border-ink bg-pop-orange"
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 rotate-[-3deg] items-center justify-center rounded-[6px] border-2 border-highlight bg-highlight font-mono text-[12px] font-black tracking-[-0.04em] text-night shadow-[4px_4px_0_var(--color-brand)]"
            >
              CO
            </span>
            <span className="text-[16px] font-black tracking-[-0.03em] text-night-ink">CampusOverflow</span>
          </div>

          <span className="co-sticker mt-14">Ask better. Learn deeper.</span>
          <h2
            aria-label="把问题问清楚，把知识留下来。"
            className="co-display mt-6 text-[62px] leading-[0.86] text-night-ink xl:text-[84px]"
          >
            <span className="co-kinetic-mask" aria-hidden="true">
              <span className="co-kinetic-line block">把问题</span>
            </span>
            <span className="co-kinetic-mask" aria-hidden="true">
              <span className="co-kinetic-line co-delay-1 block">问清楚，</span>
            </span>
            <span className="co-kinetic-mask" aria-hidden="true">
              <span className="co-kinetic-line co-delay-2 block text-highlight">把知识</span>
            </span>
            <span className="co-kinetic-mask" aria-hidden="true">
              <span className="co-kinetic-line co-delay-3 block">留下来。</span>
            </span>
          </h2>
          <p className="co-kinetic-side co-delay-3 mt-7 max-w-[34ch] text-[15px] font-bold leading-relaxed text-night-muted">
            课程问答、教材检索与 AI 辅助回答，在同一张讨论桌上发生。
          </p>
        </div>

        <div className="relative grid grid-cols-3 gap-3 border-t-2 border-night-line pt-6">
          {[
            { index: "01", label: "提问与讨论", block: "bg-highlight text-ink rotate-[-1deg]" },
            { index: "02", label: "教材级检索", block: "bg-brand text-white rotate-[1deg]" },
            { index: "03", label: "人工确认", block: "bg-pop-orange text-white rotate-[-1deg]" },
          ].map((item) => (
            <div
              key={item.index}
              className={`border-2 border-ink p-3 shadow-[4px_4px_0_var(--color-night-ink)] ${item.block}`}
            >
              <p className="font-mono text-[12px] font-black">{item.index}</p>
              <p className="mt-1 text-[12px] font-bold">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="relative flex min-h-[100dvh] items-center justify-center px-5 py-10 sm:px-8 lg:min-h-0">
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-4 bg-highlight lg:hidden" />
        <div className="w-full max-w-[440px]">{children}</div>
      </section>
    </main>
  );
}
