import type { ReactNode } from "react";

/**
 * 页内提示：区别于 Toast 的瞬时反馈，用于需要用户持续看到的说明。
 * 四种语气：info / success / warning / danger，均为"色块 + 文字 + 标题"，
 * 不只靠颜色区分（设计系统 §3.3）。
 */
export type AlertTone = "info" | "success" | "warning" | "danger";

const TONE_MAP: Record<AlertTone, { container: string; title: string }> = {
  info: { container: "border-line bg-panel text-ink", title: "text-ink" },
  success: {
    container: "border-success/40 bg-success-soft text-success-ink",
    title: "text-success-ink",
  },
  warning: {
    container: "border-warning/40 bg-warning-soft text-warning-ink",
    title: "text-warning-ink",
  },
  danger: {
    container: "border-danger-line bg-danger-soft text-danger-ink",
    title: "text-danger-ink",
  },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className = "",
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  /** 右侧操作区（如"重新加载"按钮） */
  action?: ReactNode;
  className?: string;
}) {
  const item = TONE_MAP[tone];
  return (
    <div
      // danger / warning 属于需要立即播报的信息
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-[13px] leading-relaxed ${item.container} ${className}`}
    >
      <div className="flex flex-col gap-1">
        {title ? <p className={`text-[13px] font-semibold ${item.title}`}>{title}</p> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
