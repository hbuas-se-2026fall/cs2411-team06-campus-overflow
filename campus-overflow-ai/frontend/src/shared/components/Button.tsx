"use client";

import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-brand text-white shadow-card hover:bg-brand-strong",
  ghost: "border-line bg-white text-ink-muted hover:border-brand-line hover:bg-brand-soft hover:text-brand-strong",
  danger: "border-transparent bg-danger text-white shadow-card hover:bg-danger-ink",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  md: "h-10 px-5 text-[14px]",
  sm: "h-9 px-3.5 text-[13px]",
};

export function Button({
  variant = "primary",
  size,
  isLoading = false,
  type = "button",
  disabled,
  className = "",
  children,
  ...rest
}: ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}) {
  // 未显式指定 size 时：次按钮默认 36px，主/危险按钮 40px（页面控件级设计说明 §0.2）
  const resolvedSize = size ?? (variant === "ghost" ? "sm" : "md");
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`co-focusable inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold transition-[scale,background-color,border-color,color] duration-150 ease-standard active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none motion-reduce:transition-none motion-reduce:active:scale-100 ${VARIANT_CLASS[variant]} ${SIZE_CLASS[resolvedSize]} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 animate-spin rounded-full border border-current border-t-transparent motion-reduce:animate-none"
        />
      ) : null}
      {children}
    </button>
  );
}
