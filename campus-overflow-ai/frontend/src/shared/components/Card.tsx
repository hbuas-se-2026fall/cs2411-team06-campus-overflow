import type { ReactNode } from "react";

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
      className={`relative rounded-[14px] border border-line bg-white shadow-card ${isPadded ? "p-5" : ""} ${
        isHoverable
          ? "cursor-pointer transition-[border-color,box-shadow,translate] duration-200 ease-standard hover:border-brand-line hover:shadow-hover motion-safe:hover:-translate-y-0.5"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
