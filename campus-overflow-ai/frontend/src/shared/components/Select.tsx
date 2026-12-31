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
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label ? (
        <label htmlFor={selectId} className="text-[13px] font-medium text-ink">
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        aria-invalid={hasError || undefined}
        className={`co-field h-11 cursor-pointer ${className}`}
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
