"use client";

import { useId } from "react";
import type { ComponentProps } from "react";

export interface FormFieldExtra {
  label?: string;
  error?: string;
  hint?: string;
}

// 表单控件共用包装：label 关联 + 行内错误/提示（错误优先于提示）
export function renderFieldFooter(error: string | undefined, hint: string | undefined) {
  if (error) {
    return (
      <p role="alert" className="mt-0.5 text-[12px] font-bold text-danger-ink">
        {error}
      </p>
    );
  }
  if (hint) {
    return <p className="mt-0.5 text-[12px] text-ink-subtle">{hint}</p>;
  }
  return null;
}

export function Input({
  label,
  error,
  hint,
  id,
  className = "",
  ...rest
}: ComponentProps<"input"> & FormFieldExtra) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hasError = typeof error === "string" && error.length > 0;
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-[12px] font-bold tracking-[0.01em] text-ink">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={hasError || undefined}
        className={`h-11 w-full rounded-[8px] border-2 bg-canvas px-3.5 text-[14px] font-medium text-ink shadow-[3px_3px_0_var(--color-ink)] placeholder:text-ink-subtle transition-[border-color,box-shadow,background-color,transform] duration-150 ease-standard hover:border-brand focus:border-brand focus:shadow-[4px_4px_0_var(--color-brand)] focus:outline-none disabled:cursor-not-allowed disabled:bg-panel disabled:opacity-65 disabled:shadow-none ${
          hasError
            ? "border-danger focus:border-danger focus:shadow-[4px_4px_0_var(--color-danger)]"
            : "border-ink"
        } ${className}`}
        {...rest}
      />
      {renderFieldFooter(error, hint)}
    </div>
  );
}
