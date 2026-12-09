import type { ReactNode } from "react";

// 卡片容器：12px 圆角 + 1px line 描边（设计系统 §2：不用重投影）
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
      className={`rounded-lg border border-line bg-canvas ${isPadded ? "p-4" : ""} ${
        isHoverable
          ? "cursor-pointer transition-[border-color,box-shadow,transform] duration-150 ease-standard hover:-translate-y-px hover:border-ink-subtle hover:shadow-[0_1px_2px_rgba(15,15,15,0.06)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
