import Link from "next/link";

import { ErrorState } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ArrowRightIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

// 课程不存在 / 软删（或路由参数非法）的 404 视图
export function CourseNotFound() {
  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame co-stagger-in group mx-auto flex max-w-[540px] flex-col items-center gap-4 p-6 text-center sm:p-8"
    >
      <div className="w-full">
        <ErrorState message="课程不存在或已删除" />
      </div>
      <OrnateRuleDivider className="w-full max-w-[260px]" />
      <Link
        href="/courses"
        className="co-focusable co-btn-sheen inline-flex w-fit items-center gap-1.5 rounded-[10px] border border-brand-line bg-brand-soft px-4 py-2 text-[13px] font-bold text-brand-strong shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-highlight hover:shadow-hover active:translate-y-0 active:shadow-none"
      >
        返回课程列表
        <ArrowRightIcon className="size-3.5" />
      </Link>
    </SpotlightSurface>
  );
}
