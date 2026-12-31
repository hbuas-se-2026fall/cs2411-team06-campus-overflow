"use client";

export interface TabNavItem {
  key: string;
  label: string;
}

// 页内页签/排序筛选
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
      className={`inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-xl border border-line bg-panel p-1 ${className}`}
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
            className={`co-focusable min-h-9 cursor-pointer rounded-md px-3.5 text-[13px] font-medium transition-colors duration-150 ease-standard ${
              isActive
                ? "bg-white text-brand shadow-card"
                : "text-ink-muted hover:bg-white hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
