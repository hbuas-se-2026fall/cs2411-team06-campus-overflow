import type { ReactNode } from "react";

// 布局容器：左主操作、右筛选，窄屏自动换行（问题广场筛选条等）
export function FilterBar({
  actions,
  filters,
  className = "",
}: {
  actions?: ReactNode;
  filters?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 flex-wrap items-center gap-3 rounded-[12px] border border-line bg-panel/75 px-4 py-3 ${className}`}
    >
      <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 empty:hidden">{actions}</div>
      <div className="flex min-w-0 max-w-full flex-auto flex-wrap items-center gap-2 empty:hidden sm:justify-end">{filters}</div>
    </div>
  );
}
