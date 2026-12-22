"use client";

import { useId } from "react";
import type { ComponentProps } from "react";

import { renderFieldFooter, type FormFieldExtra } from "./Input";

export interface SelectOption {
  value: string;
  label: string;
}

// 简单优先：原生 select + options 数组；需要分组等复杂结构时可直接传 children
export function Select({
  label,
  error,
  hint,
  options,
  children,
  id,
  className = "",
  ...rest
}: ComponentProps<"select"> & FormFieldExtra & { options?: SelectOption[] }) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const hasError = typeof error === "string" && error.length > 0;
  return (
    <div className="flex w-full flex-col gap-1.5">
      {label ? (
        <label htmlFor={selectId} className="text-[12px] font-bold tracking-[0.01em] text-ink">
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        aria-invalid={hasError || undefined}
        className={`h-11 w-full cursor-pointer rounded-[8px] border-2 bg-canvas px-3.5 text-[14px] font-medium text-ink shadow-[3px_3px_0_var(--color-ink)] transition-[border-color,box-shadow,background-color] duration-150 ease-standard hover:border-brand focus:border-brand focus:shadow-[4px_4px_0_var(--color-brand)] focus:outline-none disabled:cursor-not-allowed disabled:bg-panel disabled:opacity-65 disabled:shadow-none ${
          hasError
            ? "border-danger focus:border-danger focus:shadow-[4px_4px_0_var(--color-danger)]"
            : "border-ink"
        } ${className}`}
        {...rest}
      >
        {options
          ? options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          : children}
      </select>
      {renderFieldFooter(error, hint)}
    </div>
  );
}
