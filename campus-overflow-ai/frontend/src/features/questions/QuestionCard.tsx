"use client";

import Link from "next/link";
import type { PointerEvent as ReactPointerEvent } from "react";
import { StatusBadge, TagChip } from "@/shared/components";
import { QUESTION_STATUS } from "@/shared/constants/domain";
import type { QuestionListItem } from "@/shared/types/question";
import { formatRelativeTime } from "@/shared/utils/format";

const ACCENT_BLOCKS = ["bg-highlight", "bg-brand", "bg-pop-orange"];

export function QuestionCard({
  question,
  courseName: courseNameProp,
}: {
  question: QuestionListItem;
  courseName?: string | null;
}) {
  const resolved = question.status === QUESTION_STATUS.resolved || question.has_accepted;
  const courseName = question.course_name || courseNameProp || `课程 #${question.course_id}`;
  const accent = ACCENT_BLOCKS[Math.abs(question.id) % ACCENT_BLOCKS.length];

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    element.style.setProperty("--spot-x", `${((px + 0.5) * 100).toFixed(1)}%`);
    element.style.setProperty("--spot-y", `${((py + 0.5) * 100).toFixed(1)}%`);
    element.style.transform = `perspective(900px) rotateX(${(-py * 3.6).toFixed(2)}deg) rotateY(${(px * 4.6).toFixed(2)}deg) translateY(-2px)`;
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.style.transform = "";
  };

  return (
    <article
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="co-tilt co-tilt-card group relative min-h-[64px] overflow-hidden rounded-[10px] border-2 border-ink bg-canvas p-5 pl-7 shadow-[5px_5px_0_var(--color-ink)] transition-[transform,border-color,box-shadow] duration-150 ease-standard hover:border-ink-subtle hover:shadow-[8px_8px_0_var(--color-brand)] motion-reduce:transition-none"
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-2.5 border-r-2 border-ink ${accent}`} />
      {/* 整卡可点：透明覆盖链接（accessible name = 标题）；卡内交互元素用 relative z-10 抬升 */}
      <Link
        href={`/questions/${question.id}`}
        aria-label={question.title}
        className="co-focusable absolute inset-0 rounded-[10px]"
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="co-kicker mb-2 flex items-center gap-2 text-ink-subtle">
            <span aria-hidden="true" className="inline-block h-2 w-2 border-2 border-ink bg-canvas" />
            {courseName}
          </p>
          <Link
            href={`/questions/${question.id}`}
            className="co-focusable text-[17px] font-black leading-snug tracking-[-0.02em] text-ink transition-colors duration-150 ease-standard hover:text-brand"
          >
            {question.title}
          </Link>
        </div>
        <StatusBadge tone={resolved ? "done" : "open"} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-medium text-ink-subtle">
        <span className="font-bold text-ink-muted">{question.author}</span>
        <span aria-hidden="true" className="font-mono text-brand">/</span>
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

      <dl className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink">
        <div className="flex items-center gap-1 rounded-[4px] border-2 border-ink bg-canvas px-2.5 py-1 font-mono shadow-[2px_2px_0_var(--color-ink)]">
          <dt className="sr-only">票数</dt>
          <dd>{question.vote_score} 票</dd>
        </div>
        <div className="flex items-center gap-1 rounded-[4px] border-2 border-ink bg-brand-soft px-2.5 py-1 font-mono shadow-[2px_2px_0_var(--color-ink)]">
          <dt className="sr-only">回答数</dt>
          <dd>{question.answer_count} 回答</dd>
        </div>
        <div className="flex items-center gap-1 rounded-[4px] border-2 border-ink bg-highlight-soft px-2.5 py-1 font-mono shadow-[2px_2px_0_var(--color-ink)]">
          <dt className="sr-only">浏览数</dt>
          <dd>{question.view_count} 浏览</dd>
        </div>
      </dl>
    </article>
  );
}
