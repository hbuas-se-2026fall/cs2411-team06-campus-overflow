"use client";

import { useId } from "react";

/**
 * 开关：用于即时生效的二元设置（如管理端运行开关）。
 * 语义上用 role="switch" + aria-checked，而不是 checkbox——读屏会播报"开/关"。
 * 视觉：粗黑轨道 + 硬投影滑块，状态变化带 150ms 位移过渡。
 */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const switchId = id ?? autoId;
  const descId = `${switchId}-desc`;

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label
          htmlFor={switchId}
          className={`text-[14px] font-bold ${disabled ? "text-ink-subtle" : "text-ink"}`}
        >
          {label}
        </label>
        {description ? (
          <p id={descId} className="text-[12px] leading-snug text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? descId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`co-focusable relative mt-0.5 h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-ink shadow-[2px_2px_0_var(--color-ink)] transition-colors duration-150 ease-standard disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none ${
          checked ? "bg-brand" : "bg-panel"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-1/2 block h-5 w-5 -translate-y-1/2 rounded-full border-2 border-ink bg-canvas shadow-[1px_1px_0_var(--color-ink)] transition-[left,background-color] duration-150 ease-standard motion-reduce:transition-none ${
            checked ? "left-[calc(100%-1.5rem)] bg-highlight" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}
