"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * 文字提示：悬停 / 聚焦时在元素上方显示一行说明。
 * 结构对齐 shadcn Tooltip（Trigger + Content），但零新增依赖：
 * 定位用 CSS 绝对定位，交互用 React 状态，不引入 Radix。
 *
 * 无障碍：触发元素加 aria-describedby 关联提示文本；
 * 纯装饰性提示传 decorative 关闭关联（内容已在别处可读）。
 */
export function Tooltip({
  content,
  children,
  side = "top",
  decorative = false,
}: {
  content: string;
  children: ReactNode;
  /** top：上方（默认）；bottom：下方 */
  side?: "top" | "bottom";
  /** true：不建立 aria-describedby 关联（内容已在别处可读） */
  decorative?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);

  // Escape 关闭；点击外部不处理（提示不拦截操作）
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  return (
    <span
      ref={wrapperRef}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span aria-describedby={!decorative && open ? tooltipId : undefined}>{children}</span>
      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className={`co-tooltip-in pointer-events-none absolute left-1/2 z-50 w-max max-w-[240px] -translate-x-1/2 rounded-[4px] border-2 border-ink bg-highlight px-2 py-1 text-[12px] font-bold leading-snug text-ink shadow-[3px_3px_0_var(--color-ink)] ${
            side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
