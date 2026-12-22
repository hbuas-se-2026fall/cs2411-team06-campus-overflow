import type { ReactNode } from "react";

// 页面级页头：小号等宽 kicker + 粗黑标题 + 底部墨线，右侧可放主操作或筛选控件
// 长标题与操作区均限制在视口宽度内：长英文/URL 任意断行，窄屏操作区换到标题下方
export function PageHeader({
  kicker,
  title,
  description,
  actions,
  headingLevel = "h1",
  className = "",
}: {
  kicker?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: "h1" | "h2";
  className?: string;
}) {
  const Heading = headingLevel;
  return (
    <header
      className={`flex min-w-0 max-w-full flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4 ${className}`}
    >
      <div className="min-w-0 max-w-full flex-1 basis-full [overflow-wrap:anywhere] sm:basis-auto">
        {kicker ? <p className="co-kicker break-words text-brand">{kicker}</p> : null}
        <Heading className="co-heading mt-1 max-w-full break-words text-[clamp(28px,4vw,38px)] text-ink">
          {title}
        </Heading>
        {description ? (
          <p className="mt-2 max-w-[64ch] break-words text-[13px] leading-relaxed text-ink-muted">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}
