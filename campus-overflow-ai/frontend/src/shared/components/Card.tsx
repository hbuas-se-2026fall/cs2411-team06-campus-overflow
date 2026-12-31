import type { ReactNode } from "react";

export function Card({
  children,
  isPadded = true,
  isHoverable = false,
  ornate = false,
  className = "",
}: {
  children: ReactNode;
  isPadded?: boolean;
  isHoverable?: boolean;
  ornate?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`relative co-paper-card rounded-[12px] border border-line ${isPadded ? "p-5" : ""} ${
        ornate ? "co-ornate-frame" : ""
      } ${
        isHoverable ? "co-card-kinetic cursor-pointer hover:border-brand-line hover:shadow-hover" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}
