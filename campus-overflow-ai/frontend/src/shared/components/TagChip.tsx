// 标签：贴纸式胶囊，粗黑边框 + 酸性黄
export function TagChip({
  label,
  selected = false,
  onClick,
}: {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}) {
  const base = "inline-flex items-center rounded-full border-2 border-ink px-2.5 py-1 text-[12px] font-bold";
  if (!onClick) {
    return <span className={`${base} bg-highlight text-ink`}>{label}</span>;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`${base} co-focusable cursor-pointer transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:shadow-[2px_2px_0_var(--color-ink)] active:translate-y-px active:shadow-none ${
        selected
          ? "bg-brand text-white"
          : "bg-canvas text-ink hover:bg-highlight"
      }`}
    >
      {label}
    </button>
  );
}
