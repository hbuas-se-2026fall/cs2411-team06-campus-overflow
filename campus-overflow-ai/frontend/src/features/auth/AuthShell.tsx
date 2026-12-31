import type { CSSProperties, ReactNode } from "react";

import { BookMark } from "@/shared/components/BookMark";
import { AuthAstrolabeArtwork } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLArmillaryCanvas } from "@/shared/components/WebGLScenes";

const CAPABILITIES = [
  { label: "课程讨论", detail: "写下问题，与师生交流思路" },
  { label: "教材检索", detail: "查找原文，核对回答的出处" },
  { label: "人工确认", detail: "审阅智能建议，再决定是否采纳" },
];

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[1.08fr_1fr]">
      <SpotlightSurface
        as="section"
        tone="night"
        filigree
        className="co-night-surface co-filigree-card group hidden min-w-0 flex-col justify-between gap-10 px-[5vw] py-12 text-night-ink lg:flex"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-radial-[at_50%_60%] from-pop-orange/20 via-brand/5 to-transparent"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 opacity-100">
          <WebGLArmillaryCanvas mode="hero" offsetX={0.14} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-night/85 via-night/25 to-night/45"
        />
        <div className="relative z-10 flex items-center gap-3 font-editorial text-xl font-semibold tracking-tight">
          <BookMark />
          CampusOverflow
        </div>

        <div className="relative z-10">
          <h2
            aria-label="把问题问清楚，把知识留下来。"
            className="co-display mb-10 text-[clamp(42px,4.8vw,80px)] leading-[1.36] tracking-tight"
          >
            <span className="block">把问题问清楚，</span>
            <span className="block text-highlight">把知识留下来。</span>
          </h2>
          <AuthAstrolabeArtwork />
        </div>

        <ol className="relative z-10 w-full max-w-[620px] text-sm">
          {CAPABILITIES.map(({ label, detail }, i) => (
            <li
              key={label}
              style={{ "--co-stagger": i } as CSSProperties}
              className="co-stagger-in group/row relative flex items-baseline gap-5 border-t border-night-line py-3 transition-colors duration-300 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-linear-to-r before:from-pop-orange/15 before:to-transparent before:opacity-0 before:transition-opacity before:duration-300 hover:border-pop-orange/50 hover:before:opacity-100"
            >
              <span className="font-mono text-xs text-brand-line transition-transform duration-300 motion-safe:group-hover/row:translate-x-1">0{i + 1}</span>
              <span className="font-medium">{label}</span>
              <span className="text-night-muted transition-colors duration-300 group-hover/row:text-highlight">{detail}</span>
            </li>
          ))}
        </ol>
      </SpotlightSurface>

      <section className="co-grid-bg flex min-h-dvh min-w-0 items-center justify-center bg-canvas px-3 py-8 sm:px-8 lg:min-h-0">
        <div className="w-full min-w-0 max-w-[440px]">
          <div className="mb-6 flex items-center justify-center gap-2.5 font-editorial text-lg font-semibold tracking-tight lg:hidden">
            <BookMark className="h-6 w-7" />
            CampusOverflow
          </div>
          <SpotlightSurface
            tone="paper"
            filigree
            className="co-surface-elevated co-filigree-card co-ornate-frame group p-7 sm:p-9"
          >
            <div className="relative z-10">{children}</div>
          </SpotlightSurface>
        </div>
      </section>
    </main>
  );
}
