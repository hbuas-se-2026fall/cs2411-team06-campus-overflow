import type { ReactNode } from "react";

import { BookMark } from "@/shared/components/BookMark";

const CAPABILITIES = [
  { label: "课程讨论", detail: "写下问题，与师生交流思路" },
  { label: "教材检索", detail: "查找原文，核对回答的出处" },
  { label: "人工确认", detail: "审阅智能建议，再决定是否采纳" },
];

// 用同一条书页曲线逐层展开，保留制图辅助线与中轴书脊。
function BookElevation() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 540 180"
      fill="none"
      stroke="currentColor"
      className="w-full max-w-[620px] text-brand-line"
    >
      <path d="M0 144H540M38 32V173M270 0V180M502 32V173" strokeOpacity=".32" />
      <path d="M0 52H540M0 112H540" strokeDasharray="2 6" strokeOpacity=".32" />
      {[1, -1].map((side) => (
        <g key={side} transform={`translate(270 144) scale(${side} 1)`}>
          {Array.from({ length: 15 }, (_, i) => (
            <path
              key={i}
              d={`M0 0 Q${70 + i * 3} ${-153 + i * 9} ${134 + i * 7} ${-120 + i * 6}`}
              strokeOpacity={i === 0 ? 0.9 : 0.45}
            />
          ))}
          <path d="M0 0 Q112 -18 232 -12 V0 H0" className="fill-brand stroke-pop-orange" />
        </g>
      ))}
    </svg>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[1.08fr_1fr]">
      <section className="hidden flex-col justify-between gap-10 bg-night px-[5vw] py-12 text-night-ink lg:flex">
        <div className="flex items-center gap-3 font-editorial text-xl font-semibold tracking-tight">
          <BookMark />
          CampusOverflow
        </div>

        <div>
          <h2
            aria-label="把问题问清楚，把知识留下来。"
            className="co-display mb-10 text-[clamp(42px,4.8vw,80px)] leading-[1.36] tracking-tight"
          >
            <span className="block">把问题问清楚，</span>
            <span className="block text-highlight">把知识留下来。</span>
          </h2>
          <BookElevation />
        </div>

        <ol className="w-full max-w-[620px] text-sm">
          {CAPABILITIES.map(({ label, detail }, i) => (
            <li key={label} className="flex items-baseline gap-5 border-t border-night-line py-3">
              <span className="font-mono text-xs text-brand-line">0{i + 1}</span>
              <span className="font-medium">{label}</span>
              <span className="text-night-muted">{detail}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex min-h-dvh min-w-0 items-center bg-canvas justify-center px-4 py-8 sm:px-8 lg:min-h-0">
        <div className="w-full min-w-0 max-w-[440px]">
          <div className="mb-6 flex items-center gap-2.5 font-editorial text-lg font-semibold tracking-tight lg:hidden">
            <BookMark className="h-6 w-7" />
            CampusOverflow
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
