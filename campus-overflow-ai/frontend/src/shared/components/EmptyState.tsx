import { Button } from "./Button";

// 空状态：说明"为什么空 + 下一步做什么"，并给一个主操作
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="co-surface flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span aria-hidden="true" className="co-bookmark mb-2 text-brand" />
      <p className="co-heading text-xl text-ink">{title}</p>
      {description ? (
        <p className="max-w-[44ch] text-[13px] font-medium leading-relaxed text-ink-muted">{description}</p>
      ) : null}
      {actionLabel && onAction ? (
        <Button onClick={onAction} className="mt-2">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
