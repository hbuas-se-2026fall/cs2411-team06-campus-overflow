"use client";

import { useEffect } from "react";

import { Button } from "./Button";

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
    <div className="co-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-night/45 backdrop-blur-[2px] px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="co-dialog-in w-full max-w-[420px] co-surface-elevated max-h-[90dvh] overflow-y-auto p-5 sm:p-6"
      >
        <div className="co-editorial-rule pb-4">
          <h2 className="co-heading break-words text-[19px] text-ink">{title}</h2>
        </div>
        {description ? (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">{description}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button
            variant="ghost"
            size="md"
            onClick={onCancel}
            autoFocus
            disabled={busy}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? "处理中…" : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
