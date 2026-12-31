"use client";

import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    "co-btn-sheen border-transparent bg-brand text-white inset-shadow-[0_1px_0] inset-shadow-canvas/20 shadow-[0_2px_6px_-2px] shadow-brand/45 hover:bg-brand-strong hover:inset-shadow-canvas/25 hover:shadow-[0_6px_14px_-4px] hover:shadow-brand/50 active:shadow-none disabled:inset-shadow-none",
  ghost: "border-line bg-canvas text-ink shadow-card motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:shadow-hover motion-safe:active:translate-y-0 hover:bg-highlight-soft hover:text-brand-strong active:shadow-none",
  danger: "border-transparent bg-danger text-white hover:bg-danger-ink",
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
      className={`co-focusable inline-flex cursor-pointer items-center justify-center gap-2 rounded-[8px] border font-medium transition-all duration-200 ease-pop active:scale-[0.98] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none motion-reduce:transition-none motion-reduce:active:scale-100 ${VARIANT_CLASS[variant]} ${SIZE_CLASS[resolvedSize]} ${className}`}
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
