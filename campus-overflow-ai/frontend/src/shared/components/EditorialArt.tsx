/**
 * 繁复学术美学矢量插画、动态天文仪与纹样（严格使用 globals.css 语义变量，零硬编码色值）。
 * 融合精密天文仪星轨、雕版展开典籍、WebGL 天光画布与多色系博物馆纹章，所有动画均在 prefers-reduced-motion 下优雅静止。
 */

import { WebGLPageCanvas } from "./WebGLScenes";

/** 首页深炭墨展卡内的精密动态天文仪 + 展开书卷星轨插画 */
export function HeroEditorialArtwork({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 320 220"
      fill="none"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <radialGradient id="co-hero-glow" cx="64%" cy="42%" r="58%">
          <stop offset="0%" stopColor="var(--color-pop-orange)" stopOpacity="0.42" />
          <stop offset="48%" stopColor="var(--color-brand)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--color-night)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="co-folio-stroke" x1="56" y1="32" x2="276" y2="176" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--color-highlight)" stopOpacity="0.95" />
          <stop offset="50%" stopColor="var(--color-pop-orange)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--color-brand-line)" stopOpacity="0.42" />
        </linearGradient>
      </defs>

      <rect width="320" height="220" fill="url(#co-hero-glow)" />

      {/* 建筑十字标尺与外切装饰弧 */}
      <path d="M18 164H306M196 14V206" stroke="var(--color-night-line)" strokeOpacity="0.85" />
      <path d="M40 96H306" stroke="var(--color-highlight)" strokeOpacity="0.12" strokeDasharray="2 6" />

      {/* 外层黄道刻度环（顺时针缓转） */}
      <g className="co-orbit-cw" style={{ transformOrigin: "196px 96px" }}>
        <circle cx="196" cy="96" r="78" stroke="var(--color-highlight)" strokeOpacity="0.22" strokeDasharray="2 5" />
        <circle cx="196" cy="96" r="70" stroke="var(--color-pop-orange)" strokeOpacity="0.26" />
        {Array.from({ length: 12 }, (_, idx) => {
          const deg = idx * 30;
          return (
            <line
              key={deg}
              x1="196"
              y1="18"
              x2="196"
              y2={idx % 3 === 0 ? "27" : "23"}
              stroke="var(--color-highlight)"
              strokeOpacity={idx % 3 === 0 ? "0.65" : "0.3"}
              strokeWidth={idx % 3 === 0 ? "1.3" : "0.9"}
              transform={`rotate(${deg} 196 96)`}
            />
          );
        })}
        <circle cx="196" cy="26" r="3" fill="var(--color-pop-orange)" />
        <circle cx="266" cy="96" r="2.2" fill="var(--color-highlight)" />
      </g>

      {/* 内层星盘经纬环（逆时针交错旋转） */}
      <g className="co-orbit-ccw" style={{ transformOrigin: "196px 96px" }}>
        <circle cx="196" cy="96" r="48" stroke="var(--color-brand-line)" strokeOpacity="0.34" strokeDasharray="6 4" />
        <ellipse cx="196" cy="96" rx="48" ry="20" stroke="var(--color-highlight)" strokeOpacity="0.22" transform="rotate(-24 196 96)" />
        <ellipse cx="196" cy="96" rx="48" ry="20" stroke="var(--color-pop-orange)" strokeOpacity="0.28" transform="rotate(24 196 96)" />
        <polygon
          points="196,48 201,56 196,64 191,56"
          fill="var(--color-highlight)"
          fillOpacity="0.65"
        />
      </g>

      {/* 暖赤陶扇面与象牙月相拼贴 */}
      <path d="M196 52 A44 44 0 0 1 240 96 L196 96 Z" fill="var(--color-pop-orange)" fillOpacity="0.24" />
      <path d="M152 96 A44 44 0 0 1 196 52 L196 96 Z" fill="var(--color-highlight)" fillOpacity="0.1" />

      {/* 展开典籍多层描边曲线 */}
      <g className="co-float-slow">
        {[1, -1].map((side) => (
          <g key={side} transform={`translate(196 164) scale(${side} 1)`}>
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                d={`M0 0 Q${40 + i * 3.2} ${-96 + i * 7.5} ${78 + i * 5.2} ${-72 + i * 5}`}
                stroke="url(#co-folio-stroke)"
                strokeWidth={i === 0 ? 1.6 : 0.95}
                strokeOpacity={i === 0 ? 0.96 : 0.48 - i * 0.03}
                className={i === 0 ? "co-draw-line" : undefined}
              />
            ))}
            <path
              d="M0 0 Q44 -13 94 -8 V0 H0"
              fill="var(--color-pop-orange)"
              fillOpacity={side === 1 ? 0.88 : 0.56}
            />
          </g>
        ))}
      </g>

      {/* 脉冲星芒节点 */}
      <g className="co-star-pulse">
        <path
          d="M196 42L198 48L204 50L198 52L196 58L194 52L188 50L194 48Z"
          fill="var(--color-highlight)"
        />
      </g>
      <circle cx="240" cy="96" r="2.8" fill="var(--color-pop-orange)" className="co-star-pulse" />
      <circle cx="152" cy="96" r="2.4" fill="var(--color-highlight)" fillOpacity="0.78" />
      <path d="M98 172 H294" stroke="var(--color-pop-orange)" strokeWidth="1.5" strokeOpacity="0.82" />
      <path d="M122 177 H270" stroke="var(--color-highlight)" strokeWidth="0.8" strokeOpacity="0.35" strokeDasharray="3 4" />
    </svg>
  );
}

/** 登录与注册页左侧巨幅藏书阁天文仪雕版插画 */
export function AuthAstrolabeArtwork({ className = "w-full max-w-[620px]" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 560 220" fill="none" className={`pointer-events-none select-none ${className}`}>
      <defs>
        <radialGradient id="co-auth-glow" cx="50%" cy="62%" r="52%">
          <stop offset="0%" stopColor="var(--color-pop-orange)" stopOpacity="0.34" />
          <stop offset="60%" stopColor="var(--color-brand)" stopOpacity="0.08" />
          <stop offset="100%" stopColor="var(--color-night)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="560" height="220" fill="url(#co-auth-glow)" />
      <path d="M0 176H560M44 26V208M280 6V214M516 26V208" stroke="var(--color-night-line)" strokeOpacity="0.85" />
      <path d="M16 64H544M16 124H544" stroke="var(--color-brand-line)" strokeDasharray="2 7" strokeOpacity="0.32" />

      {/* 中轴缓转双轨星盘 */}
      <g className="co-orbit-cw" style={{ transformOrigin: "280px 104px" }}>
        <circle cx="280" cy="104" r="84" stroke="var(--color-highlight)" strokeOpacity="0.24" strokeDasharray="3 5" />
        <circle cx="280" cy="104" r="64" stroke="var(--color-pop-orange)" strokeOpacity="0.35" />
        <circle cx="280" cy="20" r="3.2" fill="var(--color-highlight)" />
        <circle cx="344" cy="104" r="2.8" fill="var(--color-pop-orange)" />
      </g>
      <g className="co-orbit-ccw" style={{ transformOrigin: "280px 104px" }}>
        <circle cx="280" cy="104" r="46" stroke="var(--color-brand-line)" strokeOpacity="0.45" strokeDasharray="8 4" />
        <ellipse cx="280" cy="104" rx="76" ry="26" stroke="var(--color-highlight)" strokeOpacity="0.2" transform="rotate(-14 280 104)" />
        <ellipse cx="280" cy="104" rx="76" ry="26" stroke="var(--color-pop-orange)" strokeOpacity="0.25" transform="rotate(14 280 104)" />
      </g>

      {/* 展开典籍 16 层精密曲线 */}
      {[1, -1].map((side) => (
        <g key={side} transform={`translate(280 176) scale(${side} 1)`}>
          {Array.from({ length: 15 }, (_, i) => (
            <path
              key={i}
              d={`M0 0 Q${72 + i * 3} ${-156 + i * 9} ${140 + i * 7} ${-124 + i * 6}`}
              stroke="var(--color-brand-line)"
              strokeWidth={i === 0 ? 1.5 : 0.9}
              strokeOpacity={i === 0 ? 0.92 : 0.44 - i * 0.018}
              className={i === 0 ? "co-draw-line" : undefined}
            />
          ))}
          <path d="M0 0 Q116 -18 238 -12 V0 H0" fill="var(--color-brand)" stroke="var(--color-pop-orange)" strokeWidth="1" />
        </g>
      ))}
      <path d="M280 48L283 56L291 59L283 62L280 70L277 62L269 59L277 56Z" fill="var(--color-highlight)" className="co-star-pulse" />
    </svg>
  );
}

/** 游客登录邀请卡内的温润旋转星盘与书卷徽章 */
export function GuestEditorialArtwork({ className = "h-20 w-32" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 132 82" fill="none" className={className}>
      <circle cx="66" cy="41" r="34" fill="var(--color-brand-soft)" />
      <g className="co-orbit-cw" style={{ transformOrigin: "66px 41px" }}>
        <circle cx="66" cy="41" r="30" stroke="var(--color-brand-line)" strokeDasharray="3 4" />
        <circle cx="66" cy="11" r="2.5" fill="var(--color-pop-orange)" />
      </g>
      {[1, -1].map((side) => (
        <g key={side} transform={`translate(66 58) scale(${side} 1)`}>
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d={`M0 0 Q${19 + i * 2} ${-36 + i * 3.8} ${36 + i * 2.5} ${-26 + i * 2.5}`}
              stroke="var(--color-brand)"
              strokeWidth={i === 0 ? 1.5 : 0.95}
              strokeOpacity={i === 0 ? 0.92 : 0.42}
            />
          ))}
          <path d="M0 0 Q20 -7 40 -4.5 V0 H0" fill="var(--color-brand)" fillOpacity={side === 1 ? 0.88 : 0.48} />
        </g>
      ))}
      <path d="M66 17L67.6 21.4L72 23L67.6 24.6L66 29L64.4 24.6L60 23L64.4 21.4Z" fill="var(--color-brand)" className="co-star-pulse" />
    </svg>
  );
}

/** AI 回答卡专属暖陶土旋转星芒徽标 */
export function AiStarburstMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={`co-star-spin ${className}`}>
      <path
        d="M12 2L13.8 8.9L20.7 7.1L15.3 12L20.7 16.9L13.8 15.1L12 22L10.2 15.1L3.3 16.9L8.7 12L3.3 7.1L10.2 8.9L12 2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** 课程卡顶栏精密几何学科纹章（悬停可随父级 group 轻盈旋转放大） */
export function CourseDisciplinePattern({
  variant,
  className = "",
}: {
  variant: number;
  className?: string;
}) {
  const mode = Math.abs(variant) % 4;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 80"
      fill="none"
      stroke="currentColor"
      className={`pointer-events-none select-none transition-transform duration-500 ease-pop group-hover:scale-110 group-hover:rotate-3 ${className}`}
    >
      {mode === 0 ? (
        <>
          <circle cx="186" cy="40" r="48" strokeOpacity="0.22" strokeDasharray="3 4" />
          <circle cx="186" cy="40" r="32" strokeOpacity="0.35" />
          <circle cx="186" cy="40" r="16" fill="currentColor" fillOpacity="0.14" strokeOpacity="0.45" />
          <path d="M124 40H236M186 0V80M152 6L220 74M220 6L152 74" strokeOpacity="0.18" />
          <polygon points="186,20 190,28 186,36 182,28" fill="currentColor" fillOpacity="0.32" stroke="none" />
        </>
      ) : mode === 1 ? (
        <>
          <path d="M114 78 L172 10 L230 78" strokeOpacity="0.26" />
          <path d="M134 78 L172 30 L210 78" strokeOpacity="0.36" />
          <rect x="156" y="24" width="32" height="32" rx="4" transform="rotate(45 172 40)" fill="currentColor" fillOpacity="0.13" strokeOpacity="0.38" />
          <rect x="163" y="31" width="18" height="18" rx="2" transform="rotate(45 172 40)" strokeOpacity="0.45" />
          <circle cx="172" cy="40" r="3" fill="currentColor" fillOpacity="0.5" stroke="none" />
        </>
      ) : mode === 2 ? (
        <>
          <path d="M116 64 Q174 6 232 64" strokeOpacity="0.35" />
          <path d="M126 70 Q174 20 222 70" strokeOpacity="0.26" />
          <path d="M138 76 Q174 36 210 76" strokeOpacity="0.2" />
          <circle cx="174" cy="24" r="4" fill="currentColor" fillOpacity="0.4" stroke="none" />
          <circle cx="142" cy="48" r="2.8" fill="currentColor" fillOpacity="0.32" stroke="none" />
          <circle cx="206" cy="48" r="2.8" fill="currentColor" fillOpacity="0.32" stroke="none" />
          <path d="M142 48 L174 24 L206 48" strokeOpacity="0.35" strokeDasharray="2 3" />
        </>
      ) : (
        <>
          <path d="M132 18 H220 M132 40 H220 M132 62 H220" strokeOpacity="0.18" />
          <path d="M150 6 V74 M176 6 V74 M202 6 V74" strokeOpacity="0.18" />
          <circle cx="150" cy="40" r="4.5" fill="currentColor" fillOpacity="0.3" stroke="none" />
          <circle cx="176" cy="18" r="3.5" fill="currentColor" fillOpacity="0.24" stroke="none" />
          <circle cx="202" cy="62" r="4.5" fill="currentColor" fillOpacity="0.38" stroke="none" />
          <path d="M150 40 L176 18 L202 62 L150 40" strokeOpacity="0.42" />
        </>
      )}
    </svg>
  );
}

/** 极细学术菱星分隔饰带（用于区块标题与 Hero 装饰节奏） */
export function OrnateRuleDivider({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center gap-2 text-brand-line ${className}`}>
      <span className="h-px flex-1 bg-gradient-to-r from-brand-line via-line to-transparent" />
      <span className="size-1 rotate-45 bg-brand-line/80" />
      <svg viewBox="0 0 16 16" fill="none" className="size-3.5 shrink-0 text-brand co-star-pulse">
        <path d="M8 1L9.6 6.4L15 8L9.6 9.6L8 15L6.4 9.6L1 8L6.4 6.4Z" fill="currentColor" />
      </svg>
      <span className="size-1 rotate-45 bg-brand-line/80" />
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-brand-line/80" />
    </div>
  );
}

/** 雕版卷草与星菱四角纹饰（用于旗舰展卡、领奖台、AI 观象台与主回答卡） */
export function ArchivalFiligreeCorners({
  tone = "paper",
}: {
  tone?: "paper" | "night" | "gilded";
}) {
  const strokeClass =
    tone === "night"
      ? "text-pop-orange/70"
      : tone === "gilded"
        ? "text-brand/70"
        : "text-brand-line";
  const accentClass = tone === "night" ? "text-highlight/80" : "text-brand";

  const cornerSvg = (
    <svg aria-hidden="true" viewBox="0 0 28 28" fill="none" className="h-5 w-5">
      <path d="M1.5 22V4.5A3 3 0 0 1 4.5 1.5H22" stroke="currentColor" strokeWidth="1.25" />
      <path d="M5.5 16V7.5A2 2 0 0 1 7.5 5.5H16" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.65" />
      <path d="M9.5 9.5L11 12.2L13.7 13.7L11 15.2L9.5 17.9L8 15.2L5.3 13.7L8 12.2Z" className={accentClass} fill="currentColor" fillOpacity="0.55" />
      <circle cx="22" cy="1.5" r="1.2" fill="currentColor" />
      <circle cx="1.5" cy="22" r="1.2" fill="currentColor" />
    </svg>
  );

  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 top-1.5 z-10 transition-transform duration-300 ease-pop group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 ${strokeClass}`}
      >
        {cornerSvg}
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-1.5 top-1.5 z-10 -scale-x-100 transition-transform duration-300 ease-pop group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${strokeClass}`}
      >
        {cornerSvg}
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 left-1.5 z-10 -scale-y-100 transition-transform duration-300 ease-pop group-hover:-translate-x-0.5 group-hover:translate-y-0.5 ${strokeClass}`}
      >
        {cornerSvg}
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 right-1.5 z-10 -scale-x-100 -scale-y-100 transition-transform duration-300 ease-pop group-hover:translate-x-0.5 group-hover:translate-y-0.5 ${strokeClass}`}
      >
        {cornerSvg}
      </span>
    </>
  );
}

/** 学术蜡封旋转印章（用于采纳答案、官方认证助教、荣誉榜前三甲） */
export function ScholarSealMark({
  tone = "brand",
  label,
  className = "size-11",
}: {
  tone?: "brand" | "success" | "warning" | "slate";
  label?: string;
  className?: string;
}) {
  const toneColor =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : tone === "slate"
          ? "text-slate-accent"
          : "text-brand";

  return (
    <span aria-hidden="true" className={`relative inline-grid place-items-center shrink-0 ${toneColor} ${className}`}>
      <svg viewBox="0 0 48 48" fill="none" className="co-seal-spin size-full">
        <circle cx="24" cy="24" r="21" stroke="currentColor" strokeOpacity="0.35" strokeDasharray="2 3" />
        <circle cx="24" cy="24" r="17.5" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.65" />
        {Array.from({ length: 12 }, (_, idx) => (
          <line
            key={idx}
            x1="24"
            y1="3.5"
            x2="24"
            y2="7"
            stroke="currentColor"
            strokeWidth={idx % 3 === 0 ? "1.4" : "0.9"}
            strokeOpacity={idx % 3 === 0 ? "0.75" : "0.4"}
            transform={`rotate(${idx * 30} 24 24)`}
          />
        ))}
      </svg>
      <span className="absolute inset-0 grid place-items-center font-editorial text-[12px] font-bold leading-none">
        {label ?? "✦"}
      </span>
    </span>
  );
}

/** AI 观象台双轨天球星核（用于学生/教师/管理端 AI 助手与 Agent 观测台） */
export function ObservatoryOrbArt({
  active = false,
  className = "size-20",
}: {
  active?: boolean;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 96"
      fill="none"
      className={`pointer-events-none select-none shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id="co-orb-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-pop-orange)" stopOpacity={active ? "0.48" : "0.28"} />
          <stop offset="65%" stopColor="var(--color-highlight)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="var(--color-canvas)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="48" cy="48" r="44" fill="url(#co-orb-core)" className={active ? "co-orb-pulse" : undefined} />
      <g className="co-orbit-cw" style={{ transformOrigin: "48px 48px" }}>
        <circle cx="48" cy="48" r="40" stroke="var(--color-brand-line)" strokeDasharray="2 4" strokeOpacity="0.85" />
        <circle cx="48" cy="8" r="2.8" fill="var(--color-pop-orange)" />
        <circle cx="88" cy="48" r="2" fill="var(--color-brand)" />
      </g>
      <g className="co-orbit-ccw" style={{ transformOrigin: "48px 48px" }}>
        <circle cx="48" cy="48" r="29" stroke="var(--color-pop-orange)" strokeOpacity="0.55" strokeDasharray="7 4" />
        <ellipse cx="48" cy="48" rx="34" ry="13" stroke="var(--color-brand)" strokeOpacity="0.35" transform="rotate(-26 48 48)" />
        <ellipse cx="48" cy="48" rx="34" ry="13" stroke="var(--color-pop-orange)" strokeOpacity="0.35" transform="rotate(26 48 48)" />
      </g>
      <g className={active ? "co-star-spin" : "co-star-pulse"} style={{ transformOrigin: "48px 48px" }}>
        <path
          d="M48 31L51.2 43.2L63.4 46.4L51.2 49.6L48 61.8L44.8 49.6L32.6 46.4L44.8 43.2Z"
          fill="var(--color-brand)"
        />
        <circle cx="48" cy="46.4" r="3" fill="var(--color-highlight)" />
      </g>
    </svg>
  );
}

/** 页头精密徽记分隔线（用于 PageHeader 与二级展幅页头） */
export function OrnateSectionCrest({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center gap-2.5 text-brand-line ${className}`}>
      <span className="h-[1.5px] w-7 rounded-full bg-gradient-to-r from-brand to-pop-orange" />
      <svg viewBox="0 0 18 18" fill="none" className="size-3.5 shrink-0 text-brand">
        <path d="M9 1.5L10.8 7.2L16.5 9L10.8 10.8L9 16.5L7.2 10.8L1.5 9L7.2 7.2Z" fill="currentColor" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-brand-line via-line to-transparent" />
      <span className="hidden size-1.5 rotate-45 border border-brand-line sm:inline-block" />
    </div>
  );
}

/** 三端工作区环境天光与藏书阁天文仪底纹（pointer-events-none，零布局干扰） */
export function PageAtmosphereBackdrop({
  variant = "student",
}: {
  variant?: "student" | "teacher" | "admin";
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* 实时 GPU WebGL 暖光纸纹、扭索波纹与指针交互星尘层 */}
      <WebGLPageCanvas variant={variant} className="absolute inset-0 opacity-90" />
      {/* 顶光呼吸暖釉 */}
      <div
        className="co-skylight-drift absolute -right-24 -top-28 h-[420px] w-[520px] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            variant === "admin"
              ? "radial-gradient(circle, color-mix(in srgb, var(--color-slate-accent) 14%, transparent) 0%, color-mix(in srgb, var(--color-pop-orange) 10%, transparent) 48%, transparent 72%)"
              : variant === "teacher"
                ? "radial-gradient(circle, color-mix(in srgb, var(--color-success) 13%, transparent) 0%, color-mix(in srgb, var(--color-highlight) 32%, transparent) 52%, transparent 74%)"
                : "radial-gradient(circle, color-mix(in srgb, var(--color-pop-orange) 16%, transparent) 0%, color-mix(in srgb, var(--color-highlight) 36%, transparent) 52%, transparent 74%)",
        }}
      />
      {/* 右上角极淡慢转天文仪线稿水印 */}
      <svg
        viewBox="0 0 360 360"
        fill="none"
        className="absolute -right-20 top-14 size-[340px] text-brand-line/30 sm:size-[420px]"
      >
        <g className="co-orbit-cw" style={{ transformOrigin: "180px 180px" }}>
          <circle cx="180" cy="180" r="156" stroke="currentColor" strokeDasharray="2 7" />
          <circle cx="180" cy="180" r="128" stroke="currentColor" strokeOpacity="0.65" />
          <circle cx="180" cy="24" r="3" fill="var(--color-pop-orange)" fillOpacity="0.45" />
        </g>
        <g className="co-orbit-ccw" style={{ transformOrigin: "180px 180px" }}>
          <circle cx="180" cy="180" r="92" stroke="currentColor" strokeDasharray="8 6" strokeOpacity="0.55" />
          <ellipse cx="180" cy="180" rx="140" ry="44" stroke="currentColor" strokeOpacity="0.45" transform="rotate(-22 180 180)" />
          <ellipse cx="180" cy="180" rx="140" ry="44" stroke="currentColor" strokeOpacity="0.35" transform="rotate(22 180 180)" />
        </g>
      </svg>
      {/* 左下角极淡星轨弧线 */}
      <svg
        viewBox="0 0 260 260"
        fill="none"
        className="absolute -bottom-24 -left-20 hidden size-[280px] text-line/65 lg:block"
      >
        <g className="co-orbit-ccw" style={{ transformOrigin: "130px 130px" }}>
          <circle cx="130" cy="130" r="114" stroke="currentColor" strokeDasharray="3 6" />
          <circle cx="130" cy="130" r="82" stroke="currentColor" strokeOpacity="0.7" />
        </g>
      </svg>
    </div>
  );
}
