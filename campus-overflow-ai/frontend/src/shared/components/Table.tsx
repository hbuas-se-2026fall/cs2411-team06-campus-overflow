import type { ReactNode } from "react";

/**
 * 表格：管理端列表用。浅色表头，风险行保留语义底色。
 * 结构对齐 shadcn Table（Table / TableHeader / TableBody / TableRow / TableHead / TableCell），
 * 但用复合组件写法保持语义标签（table / thead / tbody / tr / th / td）。
 *
 * 横向溢出时外层容器滚动，表头不跟随换行。
 */
export function Table({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`w-full overflow-x-auto co-surface ${className}`}
    >
      <table className="w-full border-collapse tabular-nums text-left text-[13px] text-ink">{children}</table>
    </div>
  );
}

export function TableHeader({ children }: { children: ReactNode }) {
  return <thead className="bg-panel">{children}</thead>;
}

export function TableBody({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function TableRow({
  children,
  isHighlighted = false,
}: {
  children: ReactNode;
  /** 危险行高亮（如失败的运行记录） */
  isHighlighted?: boolean;
}) {
  return (
    <tr
      className={`border-b border-line transition-colors duration-150 ease-standard last:border-b-0 ${
        isHighlighted ? "bg-danger-soft" : "hover:bg-highlight-soft"
      }`}
    >
      {children}
    </tr>
  );
}

export function TableHead({
  children,
  align = "left",
  className = "",
}: {
  children: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  const alignClass =
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  return (
    <th
      scope="col"
      className={`whitespace-nowrap border-b border-line px-4 py-3 text-[12px] font-semibold text-ink-muted ${alignClass} ${className}`}
    >
      {children}
    </th>
  );
}

export function TableCell({
  children,
  align = "left",
  className = "",
}: {
  children: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  const alignClass =
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";
  return <td className={`px-4 py-3 align-middle ${alignClass} ${className}`}>{children}</td>;
}
