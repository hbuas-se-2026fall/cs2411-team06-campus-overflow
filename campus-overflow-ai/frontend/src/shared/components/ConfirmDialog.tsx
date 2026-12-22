"use client";

import { useEffect } from "react";

// 危险操作二次确认（设计系统 §2：删除/封禁类必须有二次确认）
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** 请求进行中：禁用两个按钮并锁住 ESC，避免重复提交或中途关闭 */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // 键盘可达：ESC 关闭（焦点默认落在"取消"上，避免误触危险操作）
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel, busy]);

  if (!open) return null;

  return (
    <div className="co-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-ink/65 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="co-dialog-in w-full max-w-[420px] rounded-[12px] border-2 border-ink bg-canvas p-6 shadow-[8px_8px_0_var(--color-ink)]"
      >
        <div className="flex items-center justify-between gap-3 border-b-2 border-ink pb-3">
          <h2 className="co-heading text-[19px] text-ink">{title}</h2>
          <span
            aria-hidden="true"
            className={`h-2.5 w-8 rotate-2 border-2 border-ink shadow-[2px_2px_0_var(--color-ink)] ${
              danger ? "bg-danger" : "bg-highlight"
            }`}
          />
        </div>
        {description ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">{description}</p>
        ) : null}
        <div className="mt-6 flex justify-end gap-2 border-t-2 border-ink pt-4">
          <button
            type="button"
            onClick={onCancel}
            autoFocus
            disabled={busy}
            className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-canvas px-4 py-2 text-[13px] font-bold text-ink shadow-[3px_3px_0_var(--color-ink)] transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            className={`co-focusable cursor-pointer rounded-[8px] border-2 border-ink px-4 py-2 text-[13px] font-bold text-white shadow-[3px_3px_0_var(--color-ink)] transition-[transform,background-color,opacity,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:shadow-[4px_5px_0_var(--color-ink)] active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none ${
              danger ? "bg-danger hover:opacity-95" : "bg-brand hover:bg-brand-strong"
            }`}
          >
            {busy ? "处理中…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
