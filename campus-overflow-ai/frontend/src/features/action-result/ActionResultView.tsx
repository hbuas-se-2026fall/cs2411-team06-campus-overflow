import Link from "next/link";

import { OrnateRuleDivider, ScholarSealMark } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toInternalPath } from "@/shared/utils/redirect";

// 操作结果页视图（补录页，页面控件级设计说明 §2.16）：
// 纯展示、无数据请求；结果上下文由跳转方通过 URL query 传入
// （参数约定见 src/app/(student)/action-result/page.tsx，供 G1 跳转规范引用）
export type ActionResultType = "success" | "error" | "info";

const TYPE_META: Record<
  ActionResultType,
  {
    icon: string;
    label: string;
    defaultTitle: string;
    iconClass: string;
    sealTone: "success" | "warning" | "slate";
  }
> = {
  success: {
    icon: "✓",
    label: "成功",
    defaultTitle: "操作成功",
    iconClass: "border-success/35 bg-success-soft text-success-ink",
    sealTone: "success",
  },
  error: {
    icon: "✗",
    label: "失败",
    defaultTitle: "操作失败",
    iconClass: "border-danger-line bg-danger-soft text-danger-ink",
    sealTone: "warning",
  },
  info: {
    icon: "ℹ",
    label: "提示",
    defaultTitle: "温馨提示",
    iconClass: "border-slate-accent/35 bg-slate-soft text-slate-ink",
    sealTone: "slate",
  },
};

export interface ActionResultData {
  type: ActionResultType;
  title: string;
  message: string | null;
  returnTo: string | null;
}

// 站内路径校验复用登录回跳规则，拦截 //evil.com 与 /\evil.com 这类开放重定向

// 解析 URL query → 视图数据（page.tsx await searchParams 后调用；参数蛇形小写）：
// type 缺省或非法值回退 info；title 缺省按 type 取默认标题；message 可选；
// return_to 仅接受站内路径，外链直接忽略（不渲染返回按钮）
export function parseActionResultQuery(
  query: Record<string, string | string[] | undefined>,
): ActionResultData {
  const firstValue = (value: string | string[] | undefined): string | null => {
    if (Array.isArray(value)) return value[0] ?? null;
    return value ?? null;
  };
  const rawType = firstValue(query.type);
  const type: ActionResultType = rawType === "success" || rawType === "error" ? rawType : "info";
  const meta = TYPE_META[type];
  const rawTitle = firstValue(query.title)?.trim() ?? "";
  const rawMessage = firstValue(query.message)?.trim() ?? "";
  const rawReturnTo = firstValue(query.return_to)?.trim() ?? "";
  return {
    type,
    title: rawTitle !== "" ? rawTitle : meta.defaultTitle,
    message: rawMessage !== "" ? rawMessage : null,
    returnTo: rawReturnTo !== "" ? toInternalPath(rawReturnTo) : null,
  };
}

export function ActionResultView({ type, title, message, returnTo }: ActionResultData) {
  const meta = TYPE_META[type];
  return (
    <SpotlightSurface
      as="section"
      tone="gilded"
      filigree
      tilt
      className="co-ai-surface co-filigree-card co-stagger-in group mx-auto flex w-full max-w-[500px] flex-col items-center gap-5 overflow-hidden px-7 py-12 text-center"
    >
      {/* 旋转学术蜡封光环 + 无障碍状态徽章 */}
      <div className="relative grid place-items-center">
        <ScholarSealMark tone={meta.sealTone} label="" className="size-24 opacity-90" />
        <span
          role="img"
          aria-label={meta.label}
          className={`absolute flex h-14 w-14 items-center justify-center rounded-full border text-[28px] font-bold shadow-card ${meta.iconClass}`}
        >
          {meta.icon}
        </span>
      </div>

      {/* 仅在 message 存在时渲染 p 元素，保持空摘要语义干净 */}
      <div className="flex flex-col items-center gap-2">
        <span className="co-kicker inline-flex items-center gap-1.5 text-brand">
          <span aria-hidden="true" className="inline-block size-1.5 rotate-45 bg-pop-orange" />
          操作结果
        </span>
        <h1 className="co-display text-[clamp(26px,3.2vw,32px)] text-ink">{title}</h1>
        {message ? (
          <p className="mx-auto max-w-[36ch] text-[13px] leading-relaxed text-ink-muted">
            {message}
          </p>
        ) : null}
      </div>

      <OrnateRuleDivider className="w-full max-w-[260px]" />

      <div className="mt-1 flex flex-wrap justify-center gap-3">
        <Link
          href="/questions/new"
          className="co-focusable co-btn-sheen inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-brand-strong/20 bg-brand px-5 text-[14px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-hover active:translate-y-0.5 active:shadow-none"
        >
          继续提问
          <ArrowRightIcon className="size-3.5" />
        </Link>
        {returnTo !== null ? (
          <Link
            href={returnTo}
            className="co-focusable inline-flex h-10 items-center justify-center rounded-[10px] border border-line bg-canvas px-4 text-[14px] font-medium text-ink transition-[transform,background-color,border-color] duration-150 ease-standard hover:-translate-y-0.5 hover:border-brand-line hover:bg-panel"
          >
            返回来源页
          </Link>
        ) : null}
      </div>
    </SpotlightSurface>
  );
}
