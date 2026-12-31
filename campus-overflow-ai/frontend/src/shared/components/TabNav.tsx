"use client";

export interface TabNavItem {
  key: string;
  label: string;
}

// 页内页签/排序筛选：温润陶土弹性切换态 + 底部细光线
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
      className={`inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg border border-line bg-panel/90 p-[3px] shadow-[inset_0_1px_2px_rgb(20_20_19/4%)] ${className}`}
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
            className={`co-focusable relative min-h-8 cursor-pointer rounded-md px-3.5 text-[13px] font-medium transition-all duration-200 ease-pop ${
              isActive
                ? "co-tab-active bg-canvas text-brand-strong shadow-card ring-1 ring-brand-line/60"
                : "text-ink-muted hover:bg-canvas/75 hover:text-ink"
            }`}
          >
            {tab.label}
            {isActive ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-brand via-pop-orange to-brand"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
