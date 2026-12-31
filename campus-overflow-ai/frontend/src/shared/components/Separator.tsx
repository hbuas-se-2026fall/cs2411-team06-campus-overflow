/**
 * 分隔线：区块之间的细线。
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
          ? `w-px shrink-0 self-stretch bg-line ${className}`
          : `h-px w-full bg-line ${className}`
      }
    />
  );
}
