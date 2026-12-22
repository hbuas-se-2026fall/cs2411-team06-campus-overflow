"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";

const ROWS = [
  ["问", "题"],
  ["广", "场"],
] as const;

interface DragState {
  key: string;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

/**
 * 可抓取拖拽的巨型标题：按住任意字符拖动，松手后按弹簧曲线回到原排版网格。
 * 禁用动效或触控环境保持静态标题；无障碍名称固定为“问题广场”。
 */
export function KineticTitle() {
  const letterRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const dragRef = useRef<DragState | null>(null);

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const handlePointerDown =
    (key: string) => (event: ReactPointerEvent<HTMLSpanElement>) => {
      // 触控设备保留静态标题，避免拖拽字符拦截页面纵向滚动
      if (event.button !== 0 || event.pointerType === "touch" || prefersReducedMotion()) return;
      const element = event.currentTarget;
      try {
        element.setPointerCapture(event.pointerId);
      } catch {
        // 某些无指针捕获环境忽略即可
      }
      dragRef.current = {
        key,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
      element.style.cursor = "grabbing";
      element.style.zIndex = "20";
      element.style.position = "relative";
    };

  const handlePointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const element = letterRefs.current[drag.key];
    if (!element) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 3) drag.moved = true;
    element.style.transform = `translate(${dx}px, ${dy}px) rotate(${(dx * 0.045).toFixed(2)}deg) scale(${drag.moved ? 1.05 : 1})`;
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const element = letterRefs.current[drag.key];
    dragRef.current = null;
    if (!element) return;
    try {
      element.releasePointerCapture(event.pointerId);
    } catch {
      // 已释放或环境不支持时忽略
    }
    element.style.cursor = "";
    element.style.zIndex = "";
    if (!drag.moved || prefersReducedMotion() || typeof element.animate !== "function") {
      element.style.transform = "";
      return;
    }
    const from = element.style.transform;
    element.style.transform = "";
    const animation = element.animate(
      [
        { transform: from },
        { transform: "translate(0px, 0px) rotate(0deg) scale(1)" },
      ],
      {
        duration: 680,
        easing: "cubic-bezier(0.22, 1.35, 0.36, 1)",
      },
    );
    animation.onfinish = () => {
      element.style.transform = "";
    };
  };

  return (
    <h1
      aria-label="问题广场"
      className="co-display mt-6 text-[clamp(76px,14vw,176px)] leading-[0.82] text-ink"
    >
      {ROWS.map((row, rowIndex) => (
        <span key={rowIndex} className="co-kinetic-mask" aria-hidden="true">
          <span
            className={`co-kinetic-line block ${rowIndex === 1 ? "co-delay-1 text-brand" : "text-ink"}`}
          >
            {row.map((char, charIndex) => {
              const key = `${rowIndex}-${charIndex}`;
              return (
                <span
                  key={key}
                  ref={(element) => {
                    letterRefs.current[key] = element;
                  }}
                  onPointerDown={handlePointerDown(key)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onDragStart={(event) => event.preventDefault()}
                  className="co-kinetic-letter inline-block cursor-grab select-none will-change-transform active:cursor-grabbing"
                >
                  {char}
                </span>
              );
            })}
            {rowIndex === 1 ? (
              <span aria-hidden="true" className="pointer-events-none inline-block text-ink">
                .
              </span>
            ) : null}
          </span>
        </span>
      ))}
    </h1>
  );
}
