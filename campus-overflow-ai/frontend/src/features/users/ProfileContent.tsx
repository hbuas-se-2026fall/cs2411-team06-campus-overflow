"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";

import { fetchUserAnswers, fetchUserQuestions, type UserAnswer } from "@/api/users";
import { QuestionCard } from "@/features/questions/QuestionCard";
import { EmptyState, ErrorState, LoadingSkeleton, Pagination } from "@/shared/components";
import { ScholarSealMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { Paged } from "@/shared/types/common";
import type { QuestionListItem } from "@/shared/types/question";

const PAGE_SIZE = 10;

function AnswerSummary({ answer, index }: { answer: UserAnswer; index: number }) {
  const isRecognized =
    answer.is_accepted || answer.certified_by_teacher || answer.certified_by_assistant;

  return (
    <SpotlightSurface
      as="article"
      tone={answer.is_accepted ? "gilded" : "paper"}
      ornateCorners
      style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
      className={`co-surface co-ornate-frame co-card-kinetic co-stagger-in group relative overflow-hidden p-5 ${
        answer.is_accepted ? "border-success/45" : ""
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-3.5 left-0 w-[3px] rounded-full transition-colors duration-200 ${
          answer.is_accepted
            ? "bg-success"
            : "bg-transparent group-hover:bg-brand"
        }`}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={`/questions/${answer.question_id}#answer-${answer.id}`}
            className="co-focusable co-heading text-[17px] text-ink transition-colors hover:text-brand"
          >
            {answer.question_title}
          </Link>
          <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-[14px] leading-relaxed text-ink-muted">
            {answer.body}
          </p>
        </div>
        {isRecognized ? (
          <ScholarSealMark
            tone={answer.is_accepted ? "success" : "brand"}
            label={answer.is_accepted ? "采" : "证"}
            className="size-9"
          />
        ) : null}
      </div>
      <p className="mt-3 inline-flex flex-wrap items-center rounded-full border border-line/80 bg-panel/75 px-3 py-1 font-mono text-[12px] text-ink-subtle">
        {answer.vote_score} 票
        {answer.is_accepted ? " · 已采纳" : ""}
        {answer.certified_by_teacher ? " · 教师/管理员认证" : ""}
        {answer.certified_by_assistant ? " · 助教认证" : ""}
        {answer.recommended_by_assistant ? " · 助教推荐" : ""}
      </p>
    </SpotlightSurface>
  );
}

export function ProfileContent({
  userId,
  tab,
}: {
  userId: number;
  tab: "questions" | "answers" | "hot";
}) {
  const [page, setPage] = useState(1);
  const state = useAsyncData<Paged<QuestionListItem | UserAnswer>>(
    () => tab === "answers"
      ? fetchUserAnswers(userId, page)
      : fetchUserQuestions(userId, page, tab === "hot" ? "hot" : "latest"),
    [userId, tab, page],
  );
  if (state.isLoading) return <LoadingSkeleton variant="list" count={5} />;
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.data) return <ErrorState onRetry={state.reload} />;
  const { items, total } = state.data;
  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? (
        <EmptyState
          title={
            tab === "questions" ? "还没有提问" : tab === "answers" ? "还没有回答" : "暂无热门内容"
          }
          description={tab === "hot" ? "该用户暂无按热度排序的可见提问。" : "该用户暂无可见内容。"}
        />
      ) : null}
      {items.map((item, index) => "question_title" in item
        ? <AnswerSummary key={item.id} answer={item} index={index} />
        : (
          <div
            key={item.id}
            style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
            className="co-stagger-in co-card-kinetic rounded-[14px]"
          >
            <QuestionCard question={item} />
          </div>
        ))}
      {total > PAGE_SIZE ? (
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
      ) : null}
    </div>
  );
}
