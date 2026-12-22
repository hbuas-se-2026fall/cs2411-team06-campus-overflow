import Link from "next/link";

import { ErrorState } from "@/shared/components";

// 课程不存在 / 软删（或路由参数非法）的 404 视图
export function CourseNotFound() {
  return (
    <div className="flex flex-col items-start gap-3">
      <ErrorState message="课程不存在或已删除" />
      <Link
        href="/courses"
        className="co-focusable w-fit rounded-[8px] border-2 border-ink bg-canvas shadow-[2px_2px_0_var(--color-ink)] px-3 py-1.5 text-[13px] font-bold text-ink transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0 active:shadow-none"
      >
        返回课程列表
      </Link>
    </div>
  );
}
