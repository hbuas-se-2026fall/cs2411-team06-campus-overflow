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
    <div className="relative flex flex-col items-center gap-3 rounded-[10px] border-2 border-dashed border-ink bg-canvas px-6 py-14 text-center shadow-[6px_6px_0_var(--color-ink)]">
      <span aria-hidden="true" className="h-2.5 w-16 -rotate-2 border-2 border-ink bg-highlight shadow-[2px_2px_0_var(--color-ink)]" />
      <p className="co-display text-[26px] tracking-[-0.03em] text-ink">{title}</p>
      {description ? (
        <p className="max-w-[44ch] text-[13px] font-medium leading-relaxed text-ink-muted">{description}</p>
      ) : null}
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="co-focusable mt-2 cursor-pointer rounded-[8px] border-2 border-ink bg-brand px-5 py-2.5 text-[14px] font-bold text-white shadow-[0_4px_0_var(--color-ink)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-[3px_5px_0_var(--color-ink)] active:translate-y-1 active:shadow-none"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
