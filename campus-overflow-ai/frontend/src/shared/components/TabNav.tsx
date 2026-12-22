"use client";

export interface TabNavItem {
  key: string;
  label: string;
}

// 页内页签/排序筛选：新粗野主义分段按钮，粗黑边框 + 硬投影
export function TabNav({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: TabNavItem[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex w-fit items-center gap-1 rounded-[8px] border-2 border-ink bg-canvas p-1 shadow-[3px_3px_0_var(--color-ink)] ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.key)}
            className={`co-focusable h-8 cursor-pointer rounded-[4px] px-3.5 text-[13px] font-bold transition-[background-color,color,transform] duration-150 ease-standard active:translate-y-px ${
              isActive
                ? "bg-ink text-highlight"
                : "text-ink-muted hover:bg-highlight hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
