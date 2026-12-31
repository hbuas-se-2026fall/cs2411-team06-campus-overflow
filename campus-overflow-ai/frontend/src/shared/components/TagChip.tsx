// 标签：选中状态使用实色胶囊
export function TagChip({
  label,
  selected = false,
  onClick,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  const base = "inline-flex items-center rounded-full border px-2.5 py-1 text-[12px] font-medium";
  if (!onClick) {
    return <span className={`${base} border-line bg-panel text-ink-muted`}>{label}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${base} co-focusable cursor-pointer transition-colors duration-150 ease-standard ${
        selected
          ? "border-brand-line bg-brand-soft text-brand-strong"
          : "border-line bg-canvas text-ink-muted hover:border-brand-line hover:bg-brand-soft"
      }`}
    >
      {label}
    </button>
  );
}
