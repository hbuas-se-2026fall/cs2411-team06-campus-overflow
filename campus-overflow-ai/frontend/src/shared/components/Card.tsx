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
      className={`relative co-paper-card rounded-[12px] border border-line ${isPadded ? "p-5" : ""} ${
        isHoverable
          ? "cursor-pointer transition-[border-color,box-shadow] duration-200 ease-standard hover:border-brand-line hover:shadow-hover"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
