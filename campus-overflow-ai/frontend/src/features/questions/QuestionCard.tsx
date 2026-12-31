"use client";

import Link from "next/link";
import { Avatar, StatusBadge, TagChip } from "@/shared/components";
import { CheckCircleIcon, ClockIcon, EyeIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { QUESTION_STATUS } from "@/shared/constants/domain";
import type { QuestionListItem } from "@/shared/types/question";
import { formatRelativeTime } from "@/shared/utils/format";

export function QuestionCard({
  question,
  courseName: courseNameProp,
}: {
  question: QuestionListItem;
  courseName?: string | null;
}) {
  const resolved = question.status === QUESTION_STATUS.resolved || question.has_accepted;
  const courseName = question.course_name || courseNameProp || `课程 #${question.course_id}`;

  return (
    <SpotlightSurface
      as="article"
      ornateCorners
      className={`co-surface co-card-kinetic group relative min-h-[64px] overflow-hidden p-4 sm:p-5 sm:pl-6 ${
        resolved
          ? "border-success/25 bg-gradient-to-br from-success-soft/25 via-canvas to-canvas"
          : ""
      }`}
    >
      {/* 左侧双条赤陶雕版竖线：悬停错峰上下展开 */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-3 left-0 z-[2] w-[3px] origin-top scale-y-0 rounded-r-full bg-brand transition-transform duration-300 ease-pop group-hover:scale-y-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-5 left-[5px] z-[2] w-px origin-bottom scale-y-0 rounded-full bg-pop-orange/80 transition-transform delay-75 duration-300 ease-pop group-hover:scale-y-100"
      />
      {resolved ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 z-0 size-32 rounded-full bg-success/12 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
        />
      ) : null}

      {/* 整卡可点：透明覆盖链接（accessible name = 标题）；卡内交互元素用 relative z-10 抬升 */}
      <Link
        href={`/questions/${question.id}`}
        aria-label={question.title}
        className="co-focusable absolute inset-0 z-[1] rounded-[14px]"
      />

      <div className="pointer-events-none relative z-[1] flex flex-col gap-3 sm:flex-row sm:items-stretch sm:gap-4">
        <div className="flex items-center gap-2 sm:w-[78px] sm:shrink-0 sm:flex-col sm:items-stretch sm:justify-start">
          <div className="flex min-h-[54px] flex-col items-center justify-center rounded-[10px] border border-line bg-panel px-2 py-1.5 text-center transition-all duration-200 ease-pop motion-safe:group-hover:-translate-y-0.5 group-hover:border-brand-line group-hover:bg-brand-soft/60 group-hover:shadow-card">
            <span className="font-mono text-[16px] font-bold tabular-nums leading-none text-ink transition-colors duration-200 group-hover:text-brand-strong">
              {question.vote_score}
              <span className="ml-0.5 text-[11px] font-medium text-ink-muted"> 票</span>
            </span>
          </div>
          <div
            className={`inline-flex items-center justify-center gap-1 rounded-full border px-2 py-1 text-[11px] transition-all duration-200 ease-pop motion-safe:group-hover:-translate-y-0.5 ${
              resolved
                ? "border-success/40 bg-success-soft text-success-ink shadow-xs group-hover:border-success/70"
                : "border-line bg-highlight-soft text-ink-muted group-hover:border-brand-line group-hover:bg-canvas group-hover:text-ink"
            }`}
          >
            {resolved ? <CheckCircleIcon className="size-3.5 text-success" /> : null}
            <span>{question.answer_count} 回答</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-0.5 text-[12px] text-ink-muted transition-colors duration-200 group-hover:border-brand-line/70 group-hover:bg-highlight-soft/80">
              <span aria-hidden="true" className="size-1.5 rotate-45 bg-brand" />
              {courseName}
            </span>
            <span
              className={
                resolved
                  ? "inline-flex items-center rounded-full ring-2 ring-success/20 transition-all duration-200 group-hover:ring-success/35"
                  : "inline-flex items-center"
              }
            >
              <StatusBadge tone={resolved ? "done" : "open"} />
            </span>
          </div>

          <Link
            href={`/questions/${question.id}`}
            className="co-focusable co-heading pointer-events-auto relative z-10 mt-2 block min-w-0 text-[18px] leading-snug text-ink transition-colors duration-200 ease-standard group-hover:text-brand hover:text-brand-strong"
          >
            {question.title}
          </Link>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
            <Avatar name={question.author} size="sm" className="border-brand-line bg-brand-soft text-brand-strong" />
            <span className="font-medium text-ink-muted">{question.author}</span>
            <span aria-hidden="true" className="size-1 rotate-45 bg-brand-line" />
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="size-3.5" />
              {formatRelativeTime(question.created_at)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-transparent bg-panel/70 px-2 py-0.5 transition-all duration-200 ease-pop motion-safe:group-hover:-translate-y-0.5 group-hover:border-brand-line/70 group-hover:bg-highlight-soft group-hover:text-ink-muted">
              <EyeIcon className="size-3.5" />
              {question.view_count} 浏览
            </span>
          </div>

          {question.tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {question.tags.map((tag) => (
                <Link
                  key={tag.id}
                  href={`/tags/${tag.id}`}
                  className="co-focusable pointer-events-auto relative z-10 rounded-full transition-transform duration-200 ease-pop motion-safe:hover:-translate-y-0.5"
                >
                  <TagChip label={tag.name} />
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </SpotlightSurface>
  );
}
