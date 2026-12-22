"use client";

import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "ghost" | "danger";
export type ButtonSize = "md" | "sm";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  // 新粗野主义按钮：粗黑边框 + 硬投影，保留旧测试依赖的 bg-brand / bg-danger
  primary:
    "border-2 border-ink bg-brand text-white shadow-[0_4px_0_var(--color-ink)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-[4px_6px_0_var(--color-ink)] active:translate-x-0 active:translate-y-1 active:shadow-none",
  ghost:
    "border-2 border-ink bg-canvas text-ink shadow-[0_4px_0_var(--color-ink)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight hover:shadow-[4px_6px_0_var(--color-ink)] active:translate-x-0 active:translate-y-1 active:shadow-none",
  danger:
    "border-2 border-ink bg-danger text-white shadow-[0_4px_0_var(--color-ink)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:opacity-95 hover:shadow-[4px_6px_0_var(--color-ink)] active:translate-x-0 active:translate-y-1 active:shadow-none",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  md: "h-10 px-5 text-[14px] rounded-[8px]",
  sm: "h-9 px-3.5 text-[13px] rounded-[8px]",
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
      className={`co-focusable inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 ease-standard disabled:pointer-events-none disabled:translate-x-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none motion-reduce:transition-none ${VARIANT_CLASS[variant]} ${SIZE_CLASS[resolvedSize]} ${className}`}
      {...rest}
    >
      {isLoading ? (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 animate-spin rounded-none border-2 border-current border-t-transparent motion-reduce:animate-none"
        />
      ) : null}
      {children}
    </button>
  );
}
