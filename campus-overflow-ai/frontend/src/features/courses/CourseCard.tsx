import Link from "next/link";

import type { CourseListItem } from "@/shared/types/course";

/** 课程卡（学生端接口文档 §2）：列表条目只有名称/编码/教师/成员数/问题数，没有简介 */
export function CourseCard({ course }: { course: CourseListItem }) {
  return (
    <article className="group relative overflow-hidden rounded-[10px] border-2 border-ink bg-canvas p-5 pt-6 shadow-[4px_4px_0_var(--color-ink)] transition-[transform,box-shadow,border-color] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_var(--color-brand)] motion-reduce:transition-none motion-reduce:hover:translate-x-0 motion-reduce:hover:translate-y-0">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-2 border-b-2 border-ink bg-highlight"
      />
      <Link
        href={`/courses/${course.id}`}
        className="co-focusable co-heading text-[18px] leading-snug text-ink transition-colors duration-150 ease-standard hover:text-brand"
      >
        {course.name}
      </Link>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-medium text-ink-subtle">
        <span className="rounded-[4px] border border-ink bg-panel px-1.5 py-0.5 font-mono text-[11px] font-bold text-ink">
          {course.code}
        </span>
        <span>授课：{course.teacher_name}</span>
      </div>

      <dl className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink">
        <div className="flex items-center gap-1 rounded-[4px] border-2 border-ink bg-brand-soft px-2.5 py-1 font-mono shadow-[2px_2px_0_var(--color-ink)]">
          <dt className="sr-only">成员数</dt>
          <dd>{course.member_count} 成员</dd>
        </div>
        <div className="flex items-center gap-1 rounded-[4px] border-2 border-ink bg-highlight-soft px-2.5 py-1 font-mono shadow-[2px_2px_0_var(--color-ink)]">
          <dt className="sr-only">问题数</dt>
          <dd>{course.question_count} 问题</dd>
        </div>
      </dl>

      <span
        aria-hidden="true"
        className="absolute bottom-4 right-4 font-mono text-[16px] font-bold text-ink-subtle transition-transform duration-150 ease-standard group-hover:translate-x-1 group-hover:text-ink"
      >
        →
      </span>
    </article>
  );
}
