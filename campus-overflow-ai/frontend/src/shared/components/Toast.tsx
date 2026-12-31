"use client";

import { useEffect, useRef } from "react";

// 顶部提示条：提交成功 / 失败反馈（设计系统 §5：150ms 滑入）
export type ToastTone = "success" | "error" | "info";

const TONE_MAP: Record<ToastTone, string> = {
  success: "border-success/20 bg-success-soft text-success-ink",
  error: "border-danger-line bg-danger-soft text-danger-ink",
  info: "border-brand-line bg-brand-soft text-brand-strong",
};

export function Toast({
  tone = "info",
  message,
  onClose,
}: {
  tone?: ToastTone;
  message: string;
  onClose?: () => void;
}) {
  const toastRef = useRef<HTMLDivElement>(null);

  // 原生浮层可越过父元素的层叠上下文，旧浏览器仍使用固定定位。
  useEffect(() => {
    toastRef.current?.showPopover?.();
  }, []);

  return (
    <div
      ref={toastRef}
      popover="manual"
      role="status"
      className={`co-toast-in fixed inset-auto left-1/2 top-20 z-[60] m-0 flex w-[min(90vw,400px)] -translate-x-1/2 items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-medium shadow-floating ${TONE_MAP[tone]}`}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭提示"
          className="co-focusable shrink-0 cursor-pointer rounded-md border border-current/20 bg-canvas/60 px-2 py-1 text-xs transition-colors hover:bg-canvas"
        >
          关闭
        </button>
      ) : null}
    </div>
  );
}
