/**
 * 分隔线：区块之间的粗黑细线（设计系统 §2：结构靠线条而非重投影）。
 * orientation 默认水平；vertical 用于工具栏内元素之间。
 */
export function Separator({
  orientation = "horizontal",
  className = "",
}: {
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  return (
    <div
      // 分隔线是纯视觉元素，对读屏无意义，声明为 presentational
      role="separator"
      aria-orientation={orientation}
      className={
        orientation === "vertical"
          ? `h-full w-0.5 shrink-0 self-stretch bg-ink ${className}`
          : `h-0.5 w-full bg-ink ${className}`
      }
    />
  );
}
