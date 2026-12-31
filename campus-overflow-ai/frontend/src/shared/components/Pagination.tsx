"use client";

// 页码序列：超过 7 页折叠为省略号，首尾页恒在
function buildPageItems(current: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const items: (number | "ellipsis")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) items.push("ellipsis");
  for (let i = start; i <= end; i += 1) items.push(i);
  if (end < totalPages - 1) items.push("ellipsis");
  items.push(totalPages);
  return items;
}

const ITEM_BASE =
  "co-focusable inline-flex h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border px-2.5 text-[13px] font-medium tabular-nums transition-all duration-200 ease-pop motion-safe:enabled:hover:-translate-y-0.5 motion-safe:enabled:active:scale-95 disabled:cursor-not-allowed";
const ITEM_DEFAULT =
  "border-line bg-canvas text-ink shadow-card disabled:opacity-50 enabled:hover:border-brand-line enabled:hover:bg-brand-soft enabled:hover:text-brand-strong enabled:hover:shadow-hover";

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
  className = "",
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  return (
    <nav aria-label="分页" className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        aria-label="上一页"
        disabled={isFirst}
        onClick={() => onChange(page - 1)}
        className={`${ITEM_BASE} ${ITEM_DEFAULT}`}
      >
        上一页
      </button>
      {buildPageItems(page, totalPages).map((item, index) => {
        if (item === "ellipsis") {
          return (
            <span
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="inline-flex h-10 items-center px-1 font-mono text-[13px] font-bold text-ink-subtle"
            >
              …
            </span>
          );
        }
        const isCurrent = item === page;
        return (
          <button
            key={item}
            type="button"
            aria-current={isCurrent ? "page" : undefined}
            disabled={isCurrent}
            onClick={() => onChange(item)}
            className={`${ITEM_BASE} ${
              isCurrent
                ? "co-btn-sheen border-brand bg-brand text-white shadow-[0_2px_8px_-2px] shadow-brand/50 disabled:cursor-default"
                : ITEM_DEFAULT
            }`}
          >
            {item}
          </button>
        );
      })}
      <button
        type="button"
        aria-label="下一页"
        disabled={isLast}
        onClick={() => onChange(page + 1)}
        className={`${ITEM_BASE} ${ITEM_DEFAULT}`}
      >
        下一页
      </button>
    </nav>
  );
}
