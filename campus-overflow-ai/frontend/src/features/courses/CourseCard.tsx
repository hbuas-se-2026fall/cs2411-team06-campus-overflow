import Link from "next/link";

import { CourseDisciplinePattern } from "@/shared/components/EditorialArt";
import { ArrowRightIcon, GraduationCapIcon, MessageSquareIcon, UsersIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { CourseListItem } from "@/shared/types/course";

const DISCIPLINE_TONES = [
  "bg-gradient-to-br from-brand-soft/95 via-brand-soft/65 to-highlight-soft/75 text-brand",
  "bg-gradient-to-br from-success-soft/95 via-success-soft/65 to-canvas/85 text-success",
  "bg-gradient-to-br from-slate-soft/95 via-slate-soft/70 to-canvas/85 text-slate-accent",
  "bg-gradient-to-br from-warning-soft/95 via-warning-soft/65 to-highlight-soft/75 text-warning",
] as const;

/** 课程卡（学生端接口文档 §2）：列表条目只有名称/编码/教师/成员数/问题数，没有简介；保持 Server/Client 兼容 */
export function CourseCard({ course }: { course: CourseListItem }) {
  const tone = DISCIPLINE_TONES[Math.abs(course.id) % 4];

  return (
    <SpotlightSurface
      as="article"
      ornateCorners
      tilt
      className="co-surface co-ornate-frame co-card-kinetic co-curved-bevel group relative overflow-hidden rounded-[18px] bg-canvas/95"
    >
      <div className="relative z-[1]">
        <div className={`relative h-[86px] overflow-hidden px-5 pb-3 ${tone}`}>
          <CourseDisciplinePattern
            variant={course.id}
            className="absolute inset-y-0 right-0 h-full w-[240px] opacity-95"
          />
          <div className="relative flex h-full items-center gap-2">
            <span className="co-ribbon-shine inline-flex items-center rounded-[7px] border border-current/25 bg-canvas/90 px-2.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums shadow-xs backdrop-blur-xs">
              {course.code}
            </span>
            {course.semester ? (
              <span className="rounded-full border border-current/20 bg-canvas/75 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-xs">
                {course.semester}
              </span>
            ) : null}
          </div>
          {/* 优雅雕塑弧面波浪分界线 */}
          <svg
            aria-hidden="true"
            viewBox="0 0 320 20"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 -bottom-px h-5 w-full"
          >
            <path
              d="M0 14 Q92 0 184 11 T320 8 L320 20 L0 20 Z"
              fill="color-mix(in srgb, white 78%, var(--color-canvas))"
            />
            <path
              d="M0 14 Q92 0 184 11 T320 8"
              fill="none"
              stroke="var(--color-brand-line)"
              strokeOpacity="0.65"
              strokeWidth="1.2"
            />
          </svg>
        </div>

        <div className="relative p-5">
          <Link
            href={`/courses/${course.id}`}
            className="co-focusable co-heading block text-[20px] leading-snug text-ink transition-colors duration-200 ease-standard group-hover:text-brand hover:text-brand-strong"
          >
            {course.name}
          </Link>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
            <GraduationCapIcon className="size-3.5 text-brand" />
            <span>授课：{course.teacher_name}</span>
          </div>

          <dl className="mt-4 flex flex-wrap items-center gap-2.5 pr-11 text-[12px] text-ink-muted">
            <div className="flex items-center gap-1 rounded-full border border-line bg-panel/80 px-2.5 py-0.5 font-mono tabular-nums transition-colors duration-200 group-hover:border-brand-line/70 group-hover:bg-highlight-soft">
              <UsersIcon className="size-3.5 text-brand/80" />
              <dt className="sr-only">成员数</dt>
              <dd>{course.member_count} 成员</dd>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-line bg-panel/80 px-2.5 py-0.5 font-mono tabular-nums transition-colors duration-200 group-hover:border-brand-line/70 group-hover:bg-highlight-soft">
              <MessageSquareIcon className="size-3.5 text-brand/80" />
              <dt className="sr-only">问题数</dt>
              <dd>{course.question_count} 问题</dd>
            </div>
          </dl>

          <span
            aria-hidden="true"
            className="absolute bottom-4 right-4 inline-flex size-8 items-center justify-center rounded-full border border-line bg-panel text-ink-subtle transition-all duration-300 ease-pop group-hover:translate-x-0.5 group-hover:border-brand group-hover:bg-brand group-hover:text-white group-hover:shadow-card"
          >
            <ArrowRightIcon className="size-4 transition-transform duration-300 ease-pop group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </SpotlightSurface>
  );
}
