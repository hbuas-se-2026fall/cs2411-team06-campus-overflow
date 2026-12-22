"use client";

// 顶部提示条：提交成功 / 失败反馈（设计系统 §5：150ms 滑入）
export type ToastTone = "success" | "error" | "info";

const TONE_MAP: Record<ToastTone, string> = {
  success: "bg-success-soft text-success-ink",
  error: "bg-danger-soft text-danger-ink",
  info: "bg-panel text-ink",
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
  return (
    <div
      role="status"
      className={`co-toast-in flex items-center justify-between gap-3 rounded-[8px] border-2 border-ink px-4 py-2.5 text-[13px] font-bold shadow-[4px_4px_0_var(--color-ink)] ${TONE_MAP[tone]}`}
    >
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭提示"
          className="co-focusable cursor-pointer rounded-[4px] border border-ink bg-canvas px-2 py-0.5 text-[11px] font-bold text-ink transition-colors duration-150 ease-standard hover:bg-highlight"
        >
          关闭
        </button>
      ) : null}
    </div>
  );
}
