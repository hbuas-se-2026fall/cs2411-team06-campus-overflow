import type { ReactNode } from "react";

// 卡片容器：粗黑描边 + 硬投影，新粗野主义纸卡
export function Card({
  children,
  isPadded = true,
  isHoverable = false,
  className = "",
}: {
  children: ReactNode;
  isPadded?: boolean;
  isHoverable?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-[10px] border-2 border-ink bg-canvas ${isPadded ? "p-5" : ""} ${
        isHoverable
          ? "cursor-pointer shadow-[4px_4px_0_var(--color-ink)] transition-[border-color,box-shadow,transform] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:border-ink-subtle hover:shadow-[7px_7px_0_var(--color-brand)] active:translate-x-0 active:translate-y-0 active:shadow-[4px_4px_0_var(--color-ink)] motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0"
          : "shadow-[4px_4px_0_var(--color-ink)]"
      } ${className}`}
    >
      {children}
    </div>
  );
}
