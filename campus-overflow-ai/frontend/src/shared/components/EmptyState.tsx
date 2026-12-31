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
          ? "co-stagger-in flex flex-col items-center gap-3 rounded-lg bg-panel/45 px-6 py-10 text-center"
          : "co-surface co-ornate-frame co-stagger-in flex flex-col items-center gap-3 px-6 py-12 text-center"
      }
    >
      <div className="relative mb-2 grid size-16 place-items-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          fill="none"
          className="co-orbit-cw absolute inset-0 size-full text-brand-line/70"
        >
          <circle cx="32" cy="32" r="29" stroke="currentColor" strokeDasharray="3 5" />
          <circle cx="32" cy="3" r="2" fill="var(--color-pop-orange)" />
        </svg>
        <div className="grid size-12 place-items-center rounded-full border border-line bg-canvas shadow-card">
          <BookMark className="h-6 w-7 text-ink" />
        </div>
      </div>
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
