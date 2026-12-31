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
      <p role="alert" className="mt-0.5 text-[12px] font-medium text-danger-ink">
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
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-[13px] font-medium text-ink">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={hasError || undefined}
        className={`co-field h-11 ${className}`}
        {...rest}
      />
      {renderFieldFooter(error, hint)}
    </div>
  );
}
