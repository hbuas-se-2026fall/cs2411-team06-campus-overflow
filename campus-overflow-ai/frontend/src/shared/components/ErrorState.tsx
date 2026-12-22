// 错误状态：中文说明 + 重试（不展示堆栈）
export function ErrorState({
  message = "服务暂时不可用，请稍后重试",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[10px] border-2 border-danger bg-danger-soft px-5 py-6 shadow-[5px_5px_0_var(--color-danger)]"
    >
      <div className="flex items-center gap-2">
        <span className="co-pulse-dot h-2.5 w-2.5 rounded-full border-2 border-ink bg-danger" aria-hidden="true" />
        <p className="font-mono text-[12px] font-black uppercase tracking-[0.12em] text-danger-ink">
          加载失败
        </p>
      </div>
      <p className="text-[13px] font-medium leading-relaxed text-ink-muted">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-canvas px-3.5 py-2 text-[13px] font-bold text-ink shadow-[0_3px_0_var(--color-ink)] transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-1 active:shadow-none"
        >
          重新加载
        </button>
      ) : null}
    </div>
  );
}
