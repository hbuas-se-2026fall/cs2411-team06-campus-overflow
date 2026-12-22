"use client";

import { useId } from "react";
import type { ComponentProps } from "react";

import { renderFieldFooter, type FormFieldExtra } from "./Input";

export function Textarea({
  label,
  error,
  hint,
  id,
  rows = 6,
  className = "",
  ...rest
}: ComponentProps<"textarea"> & FormFieldExtra) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const hasError = typeof error === "string" && error.length > 0;
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label ? (
        <label htmlFor={textareaId} className="text-[12px] font-bold tracking-[0.01em] text-ink">
          {label}
        </label>
      ) : null}
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={hasError || undefined}
        className={`w-full rounded-[8px] border-2 bg-canvas px-3.5 py-3 text-[14px] font-medium leading-[1.75] text-ink shadow-[3px_3px_0_var(--color-ink)] placeholder:text-ink-subtle transition-[border-color,box-shadow,background-color] duration-150 ease-standard hover:border-brand focus:border-brand focus:shadow-[4px_4px_0_var(--color-brand)] focus:outline-none disabled:cursor-not-allowed disabled:bg-panel disabled:opacity-65 disabled:shadow-none ${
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
