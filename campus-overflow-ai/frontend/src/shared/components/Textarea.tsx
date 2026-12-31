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
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label ? (
        <label htmlFor={textareaId} className="text-[13px] font-medium text-ink">
          {label}
        </label>
      ) : null}
      <textarea
        id={textareaId}
        rows={rows}
        aria-invalid={hasError || undefined}
        className={`co-field py-3 leading-[1.75] ${className}`}
        {...rest}
      />
      {renderFieldFooter(error, hint)}
    </div>
  );
}
