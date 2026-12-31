import { Button } from "./Button";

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
      className="flex flex-col items-start gap-3 rounded-[14px] border border-danger-line bg-danger-soft px-5 py-6"
    >
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-danger" aria-hidden="true" />
        <p className="text-sm font-semibold text-danger-ink">
          加载失败
        </p>
      </div>
      <p className="text-[13px] font-medium leading-relaxed text-ink-muted">{message}</p>
      {onRetry ? (
        <Button variant="ghost" onClick={onRetry}>
          重新加载
        </Button>
      ) : null}
    </div>
  );
}
