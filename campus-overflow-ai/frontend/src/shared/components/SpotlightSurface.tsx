"use client";

import type { HTMLAttributes, PointerEvent, ReactNode } from "react";
import { useRef } from "react";

import { ArchivalFiligreeCorners } from "./EditorialArt";

/**
 * 指针追随暖光表面（零 useState 重渲染）：
 * 直接通过 CSS 自定义属性 --co-mx / --co-my（以及可选 --co-rx / --co-ry 3D 微倾）
 * 驱动纸面鎏金或深炭暖光，配合雕版双线角饰（ornateCorners）或卷草雕花（filigree）
 * 营造层次丰沛的藏书阁典籍质感。
 */
export function SpotlightSurface({
  as = "div",
  tone = "paper",
  ornateCorners = false,
  filigree = false,
  tilt = false,
  className = "",
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}: {
  as?: "div" | "section" | "aside" | "article";
  tone?: "paper" | "night" | "gilded";
  ornateCorners?: boolean;
  filigree?: boolean;
  tilt?: boolean;
  className?: string;
  children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement | null>(null);
  // 缓存包围盒坐标，避免高频 pointermove 逐像素触发同步布局回流
  const rectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);

  function syncRect() {
    const node = ref.current;
    if (!node) return null;
    const r = node.getBoundingClientRect();
    const cached = { left: r.left, top: r.top, width: r.width, height: r.height };
    rectRef.current = cached;
    return cached;
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const node = ref.current;
    if (node) {
      const rect = rectRef.current ?? syncRect();
      if (rect) {
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        node.style.setProperty("--co-mx", `${x}px`);
        node.style.setProperty("--co-my", `${y}px`);
        if (tilt && rect.width > 0 && rect.height > 0) {
          const nx = (x / rect.width - 0.5) * 2;
          const ny = (y / rect.height - 0.5) * 2;
          node.style.setProperty("--co-rx", `${(-ny * 3.8).toFixed(2)}deg`);
          node.style.setProperty("--co-ry", `${(nx * 3.8).toFixed(2)}deg`);
        }
      }
    }
    onPointerMove?.(event);
  }

  function handlePointerLeave(event: PointerEvent<HTMLElement>) {
    rectRef.current = null;
    const node = ref.current;
    if (node && tilt) {
      node.style.setProperty("--co-rx", "0deg");
      node.style.setProperty("--co-ry", "0deg");
    }
    onPointerLeave?.(event);
  }

  const toneClass =
    tone === "night"
      ? "co-spotlight-night"
      : tone === "gilded"
        ? "co-spotlight-gilded"
        : "co-spotlight-paper";

  const Comp = as;
  const cornerColor = tone === "night" ? "border-pop-orange/65" : "border-brand-line";
  const dotColor = tone === "night" ? "bg-highlight/75" : "bg-brand/60";

  return (
    <Comp
      ref={ref as never}
      onPointerEnter={(event) => {
        syncRect();
        rest.onPointerEnter?.(event);
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`co-spotlight ${toneClass} ${tilt ? "co-tilt-3d" : ""} ${className}`}
      {...rest}
    >
      {tilt || filigree ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 z-[2] h-16 rounded-t-[inherit] ${
            tone === "night"
              ? "bg-gradient-to-b from-highlight/[0.08] via-pop-orange/[0.03] to-transparent"
              : "bg-gradient-to-b from-white/55 via-highlight-soft/15 to-transparent"
          }`}
        />
      ) : null}
      {filigree ? (
        <ArchivalFiligreeCorners tone={tone} />
      ) : ornateCorners ? (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1.5 top-1.5 z-10 h-3 w-3 border-l-[1.5px] border-t-[1.5px] transition-all duration-300 ease-pop group-hover:left-1 group-hover:top-1 group-hover:h-3.5 group-hover:w-3.5 ${cornerColor}`}
          >
            <span className={`absolute left-[2.5px] top-[2.5px] size-1 rotate-45 ${dotColor}`} />
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute right-1.5 top-1.5 z-10 h-3 w-3 border-r-[1.5px] border-t-[1.5px] transition-all duration-300 ease-pop group-hover:right-1 group-hover:top-1 group-hover:h-3.5 group-hover:w-3.5 ${cornerColor}`}
          >
            <span className={`absolute right-[2.5px] top-[2.5px] size-1 rotate-45 ${dotColor}`} />
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 left-1.5 z-10 h-3 w-3 border-b-[1.5px] border-l-[1.5px] transition-all duration-300 ease-pop group-hover:bottom-1 group-hover:left-1 group-hover:h-3.5 group-hover:w-3.5 ${cornerColor}`}
          >
            <span className={`absolute bottom-[2.5px] left-[2.5px] size-1 rotate-45 ${dotColor}`} />
          </span>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1.5 right-1.5 z-10 h-3 w-3 border-b-[1.5px] border-r-[1.5px] transition-all duration-300 ease-pop group-hover:bottom-1 group-hover:right-1 group-hover:h-3.5 group-hover:w-3.5 ${cornerColor}`}
          >
            <span className={`absolute bottom-[2.5px] right-[2.5px] size-1 rotate-45 ${dotColor}`} />
          </span>
        </>
      ) : null}
      {children}
    </Comp>
  );
}
