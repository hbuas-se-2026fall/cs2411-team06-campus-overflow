import Link from "next/link";

import type { CourseListItem } from "@/shared/types/course";

/** 课程卡（学生端接口文档 §2）：列表条目只有名称/编码/教师/成员数/问题数，没有简介 */
export function CourseCard({ course }: { course: CourseListItem }) {
  return (
    <article className="group relative overflow-hidden rounded-[12px] border border-line bg-canvas p-5 transition-[border-color,box-shadow] duration-150 ease-standard hover:border-brand-line hover:shadow-hover">
      <Link
        href={`/courses/${course.id}`}
        className="co-focusable co-heading font-editorial text-[20px] font-medium leading-snug text-ink transition-colors duration-150 ease-standard hover:text-brand"
      >
        {course.name}
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
        <span className="rounded-[4px] bg-panel px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink">
          {course.code}
        </span>
        <span>授课：{course.teacher_name}</span>
      </div>

      <dl className="mt-4 flex flex-wrap items-center gap-3 text-[12px] text-ink-muted">
        <div className="flex items-center gap-1 font-mono tabular-nums">
          <dt className="sr-only">成员数</dt>
          <dd>{course.member_count} 成员</dd>
        </div>
        <div className="flex items-center gap-1 font-mono tabular-nums">
          <dt className="sr-only">问题数</dt>
          <dd>{course.question_count} 问题</dd>
        </div>
      </dl>

      <span
        aria-hidden="true"
        className="absolute bottom-4 right-4 font-mono text-[16px] text-ink-subtle transition-transform duration-150 ease-standard group-hover:translate-x-1 group-hover:text-brand"
      >
        →
      </span>
    </article>
  );
}
