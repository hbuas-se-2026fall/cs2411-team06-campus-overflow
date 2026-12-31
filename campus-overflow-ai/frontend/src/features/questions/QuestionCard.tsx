"use client";

import Link from "next/link";
import { StatusBadge, TagChip } from "@/shared/components";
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
    <article className="group relative min-h-[64px] overflow-hidden rounded-[12px] border border-line bg-canvas p-5 transition-[border-color,box-shadow] duration-200 ease-standard hover:border-brand-line hover:shadow-hover">
      <span
        aria-hidden="true"
        className="absolute inset-y-3 left-0 w-[2px] rounded-full bg-transparent transition-colors duration-200 ease-standard group-hover:bg-brand"
      />
      {/* 整卡可点：透明覆盖链接（accessible name = 标题）；卡内交互元素用 relative z-10 抬升 */}
      <Link
        href={`/questions/${question.id}`}
        aria-label={question.title}
        className="co-focusable absolute inset-0 rounded-[12px]"
      />

      <p className="co-kicker mb-2 text-ink-subtle">{courseName}</p>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link
          href={`/questions/${question.id}`}
          className="co-focusable min-w-0 font-editorial text-[18px] font-medium leading-snug tracking-[-0.01em] text-ink transition-colors duration-150 ease-standard hover:text-brand"
        >
          {question.title}
        </Link>
        <StatusBadge tone={resolved ? "done" : "open"} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
        <span className="font-medium text-ink-muted">{question.author}</span>
        <span aria-hidden="true">·</span>
        <span>{formatRelativeTime(question.created_at)}</span>
      </div>

      {question.tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {question.tags.map((tag) => (
            <Link
              key={tag.id}
              href={`/tags/${tag.id}`}
              className="co-focusable relative z-10 rounded-full"
            >
              <TagChip label={tag.name} />
            </Link>
          ))}
        </div>
      ) : null}

      <dl className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-3 font-mono text-[12px] tabular-nums text-ink-muted">
        <div className="flex items-center gap-1">
          <dt className="sr-only">票数</dt>
          <dd>{question.vote_score} 票</dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="sr-only">回答数</dt>
          <dd>{question.answer_count} 回答</dd>
        </div>
        <div className="flex items-center gap-1">
          <dt className="sr-only">浏览数</dt>
          <dd>{question.view_count} 浏览</dd>
        </div>
      </dl>
    </article>
  );
}
