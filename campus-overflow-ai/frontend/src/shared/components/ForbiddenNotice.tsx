import Link from "next/link";

import { BookMark } from "./BookMark";
import {
  OrnateRuleDivider,
  PageAtmosphereBackdrop,
  ScholarSealMark,
} from "./EditorialArt";
import { ArrowRightIcon } from "./Icons";
import { SpotlightSurface } from "./SpotlightSurface";
import { WebGLArmillaryCanvas } from "./WebGLScenes";

export function ForbiddenNotice() {
  return (
    <main className="co-grid-bg relative flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 sm:px-6">
      <PageAtmosphereBackdrop variant="student" />
      <SpotlightSurface
        as="section"
        tone="night"
        filigree
        tilt
        className="co-night-surface co-filigree-card co-curved-bevel co-stagger-in group relative z-10 w-full max-w-[700px] overflow-hidden rounded-[24px] text-night-ink"
      >
        <div className="relative h-56 w-full overflow-hidden sm:h-64">
          <WebGLArmillaryCanvas mode="fractured" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night via-night/20 to-transparent"
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 700 24"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 -bottom-px z-10 h-6 w-full"
          >
            <path d="M0 18 Q210 0 420 14 T700 10 L700 24 L0 24 Z" fill="var(--color-night)" />
            <path
              d="M0 18 Q210 0 420 14 T700 10"
              fill="none"
              stroke="var(--color-pop-orange)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          </svg>
          <div className="absolute left-6 right-6 top-5 z-10 flex items-center justify-between text-sm font-medium sm:left-8 sm:right-8">
            <span className="flex items-center gap-2 font-editorial text-night-ink">
              <BookMark className="h-5 w-6" />
              CampusOverflow
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pop-orange/45 bg-night-soft/85 px-3 py-0.5 text-xs font-medium text-highlight">
              访问受限
            </span>
          </div>
          <div className="absolute bottom-5 left-6 right-6 z-10 flex items-end justify-between gap-4 sm:left-8 sm:right-8">
            <div className="flex items-center gap-4">
              <ScholarSealMark tone="warning" label="403" className="size-14 text-highlight" />
              <p className="co-number-rise font-editorial text-[clamp(48px,9vw,76px)] leading-none tracking-tight text-highlight">
                403
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 p-6 sm:p-8">
          <h1 className="co-display text-balance text-xl text-night-ink sm:text-3xl">
            你当前的角色没有访问权限
          </h1>
          <p className="mt-3 text-sm leading-7 text-night-muted">
            请切换到有权限的账号，或返回问题广场。如果你认为这是误判，请联系课程管理员。
          </p>
          <OrnateRuleDivider className="my-5 opacity-45" />
          <div className="flex flex-wrap gap-3 text-sm font-medium">
            <Link
              href="/"
              className="co-btn-sheen co-focusable-dark group/cta inline-flex h-11 items-center gap-2 rounded-md bg-brand px-5 text-white shadow-card transition-colors hover:bg-brand-strong"
            >
              回到问题广场
              <ArrowRightIcon className="size-4 transition-transform duration-200 ease-pop motion-safe:group-hover/cta:translate-x-0.5" />
            </Link>
            <Link
              href="/auth/login"
              className="co-focusable-dark inline-flex h-11 items-center rounded-md border border-night-line bg-night-soft/80 px-5 text-night-ink transition-colors hover:border-pop-orange/60 hover:bg-night-soft"
            >
              切换账号
            </Link>
          </div>
        </div>
      </SpotlightSurface>
    </main>
  );
}
