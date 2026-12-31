"use client";

import Link from "next/link";

import { Button } from "@/shared/components/Button";
import {
  OrnateRuleDivider,
  PageAtmosphereBackdrop,
  ScholarSealMark,
} from "@/shared/components/EditorialArt";
import { ArrowRightIcon, RefreshIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLArmillaryCanvas } from "@/shared/components/WebGLScenes";

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <main className="co-grid-bg relative grid min-h-dvh w-full place-items-center bg-canvas px-4 py-12 sm:px-6">
      <PageAtmosphereBackdrop variant="student" />
      <SpotlightSurface
        as="section"
        role="alert"
        tone="night"
        filigree
        tilt
        className="co-night-surface co-filigree-card co-curved-bevel co-stagger-in group relative z-10 w-full max-w-[700px] overflow-hidden rounded-[24px] text-night-ink"
      >
        {/* 顶部 3D WebGL 实体金属浑天仪与鎏金波浪曲面舞台 */}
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
          <div className="absolute bottom-5 left-6 right-6 z-10 flex items-end justify-between gap-4 sm:left-8 sm:right-8">
            <div className="flex items-center gap-4">
              <ScholarSealMark tone="warning" label="!" className="size-14 text-highlight" />
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-pop-orange/40 bg-night-soft/85 px-3 py-0.5 text-[11px] font-medium text-highlight backdrop-blur-sm">
                  <span className="co-pulse-ring size-1.5 rounded-full bg-pop-orange" aria-hidden="true" />
                  页面异常
                </span>
                <h1 className="co-display mt-2 text-2xl text-night-ink sm:text-3xl">页面加载失败</h1>
              </div>
            </div>
            <span className="hidden font-editorial text-xs tracking-[0.2em] text-night-muted/80 sm:inline">
              CAMPUSOVERFLOW
            </span>
          </div>
        </div>

        {/* 下部鎏金雕版操作舱 */}
        <div className="relative z-10 flex flex-col gap-5 bg-night/95 p-6 sm:p-8">
          <p className="text-[15px] leading-relaxed text-night-muted">
            当前页面未能正常渲染，可能是临时网络抖动或数据暂未就绪。你可以立即重新加载，或先回到问题广场继续浏览课程讨论。
          </p>
          <OrnateRuleDivider className="opacity-45" />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={reset} className="h-11 px-6">
              <RefreshIcon className="size-4" />
              重新加载
            </Button>
            <Link
              href="/"
              className="co-focusable-dark group/back inline-flex h-11 items-center gap-2 rounded-md border border-night-line bg-night-soft/80 px-5 text-sm font-medium text-night-ink transition-all duration-200 hover:border-pop-orange/60 hover:bg-night-soft"
            >
              返回问题广场
              <ArrowRightIcon className="size-4 transition-transform duration-200 ease-pop motion-safe:group-hover/back:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </SpotlightSurface>
    </main>
  );
}
