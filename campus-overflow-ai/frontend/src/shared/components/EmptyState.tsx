import { BookMark } from "./BookMark";
import { Button } from "./Button";

// 空状态：说明"为什么空 + 下一步做什么"，并给一个主操作
export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  embedded = false,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** 嵌在已有边框卡片内时去掉外层边框，避免双层套框 */
  embedded?: boolean;
}) {
  return (
    <div
      className={
        embedded
          ? "flex flex-col items-center gap-3 rounded-lg bg-panel/45 px-6 py-10 text-center"
          : "co-surface flex flex-col items-center gap-3 px-6 py-12 text-center"
      }
    >
      <BookMark className="mb-2 h-7 w-8 text-ink" />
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
