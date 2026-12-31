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
      className={`inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg border border-line bg-panel p-[3px] ${className}`}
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
            className={`co-focusable min-h-8 cursor-pointer rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ease-standard ${
              isActive
                ? "bg-canvas text-brand-strong"
                : "text-ink-muted hover:bg-canvas hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
