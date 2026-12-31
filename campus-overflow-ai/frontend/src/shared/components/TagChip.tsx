// 装饰前缀不参与标签的无障碍名称
export function TagChip({
  label,
  selected = false,
  onClick,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  const base =
    "inline-flex max-w-full items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium [overflow-wrap:anywhere]";
  const paper = "border-line bg-panel text-ink-muted";
  const prefix = <span aria-hidden="true" className="font-mono opacity-50">#</span>;
  if (!onClick) {
    return <span className={`${base} ${paper}`}>{prefix}{label}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${base} co-focusable cursor-pointer transition-colors duration-150 ease-standard ${
        selected
          ? "border-brand-line bg-brand-soft text-brand-strong"
          : `${paper} hover:border-brand-line hover:bg-brand-soft hover:text-brand-strong`
      }`}
    >
      {prefix}{label}
    </button>
  );
}
