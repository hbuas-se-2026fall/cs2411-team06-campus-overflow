"use client";

import { useState } from "react";

import { MarkdownBody } from "@/shared/components";
import type { AnswerListItem } from "@/shared/types/question";
import { formatRelativeTime } from "@/shared/utils/format";

import { VoteControl } from "./VoteControl";
import { CommentList } from "./CommentList";

export function AnswerCard({
  answer,
  canAccept,
  onAccept,
  onVote,
  canCertify = false,
  certificationSource = "teacher",
  onCertify,
  canRecommend = false,
  onRecommend,
  currentUsername,
  canModerate = false,
}: {
  answer: AnswerListItem;
  canAccept: boolean;
  onAccept: (answerId: number) => void;
  onVote: (answerId: number, value: 1 | -1) => void;
  canCertify?: boolean;
  certificationSource?: "teacher" | "assistant";
  onCertify?: (answerId: number, certified: boolean) => void;
  canRecommend?: boolean;
  onRecommend?: (answerId: number, recommended: boolean) => void;
  currentUsername?: string | null;
  canModerate?: boolean;
}) {
  const [showComments, setShowComments] = useState(false);
  const isCertified = certificationSource === "assistant"
    ? answer.certified_by_assistant === true : answer.certified_by_teacher;
  return (
    <article
      id={`answer-${answer.id}`}
      className={`flex gap-4 rounded-[10px] border-2 border-ink bg-canvas p-5 transition-shadow duration-150 ease-standard ${
        answer.is_accepted
          ? "shadow-[6px_6px_0_var(--color-success)]"
          : "shadow-[4px_4px_0_var(--color-ink)]"
      }`}
    >
      <VoteControl
        score={answer.vote_score}
        myVote={answer.my_vote}
        label={`回答 ${answer.id} 的票数`}
        onVote={(value) => onVote(answer.id, value)}
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
          {answer.is_accepted ? (
            <span className="rounded-[4px] border-2 border-ink bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success-ink shadow-[1px_1px_0_var(--color-ink)]">
              已采纳
            </span>
          ) : null}
          {answer.recommended_by_assistant ? (
            <span className="rounded-[4px] border-2 border-ink bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-strong shadow-[1px_1px_0_var(--color-ink)]">
              助教推荐
            </span>
          ) : null}
          {answer.certified_by_teacher ? (
            <span className="rounded-[4px] border-2 border-ink bg-highlight px-2 py-0.5 text-[11px] font-bold text-ink shadow-[1px_1px_0_var(--color-ink)]">
              教师/管理员认证
            </span>
          ) : null}
          {answer.certified_by_assistant ? (
            <span className="rounded-[4px] border-2 border-ink bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-strong shadow-[1px_1px_0_var(--color-ink)]">
              助教认证
            </span>
          ) : null}
          <span className="font-bold text-ink-muted">{answer.author}</span>
          <span aria-hidden="true" className="font-mono text-brand">/</span>
          <span>{formatRelativeTime(answer.created_at)}</span>
        </div>

        <div className="mt-3">
          <MarkdownBody content={answer.body} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowComments((current) => !current)}
            aria-expanded={showComments}
            className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-canvas shadow-[2px_2px_0_var(--color-ink)] px-3 py-1.5 text-[13px] font-bold text-ink transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0 active:shadow-none"
          >
            {showComments ? "收起评论" : "评论"}
          </button>
          {canAccept && !answer.is_accepted ? (
              <button
                type="button"
                onClick={() => onAccept(answer.id)}
                className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-success-soft shadow-[2px_2px_0_var(--color-ink)] px-3 py-1.5 text-[13px] font-bold text-success-ink transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0 active:shadow-none"
              >
                采纳这个回答
              </button>
            ) : null}
            {canCertify ? (
              <button
                type="button"
                onClick={() => onCertify?.(answer.id, !isCertified)}
                className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-brand-soft shadow-[2px_2px_0_var(--color-ink)] px-3 py-1.5 text-[13px] font-bold text-brand-strong transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0 active:shadow-none"
              >
                {isCertified ? "取消认证" : "认证优质内容"}
              </button>
            ) : null}
            {/* 助教推荐（US-20 / E-13）：仅助教能力位渲染，标记与采纳互不影响 */}
            {canRecommend ? (
              <button
                type="button"
                onClick={() => onRecommend?.(answer.id, !answer.recommended_by_assistant)}
                className="co-focusable cursor-pointer rounded-[8px] border-2 border-ink bg-brand-soft shadow-[2px_2px_0_var(--color-ink)] px-3 py-1.5 text-[13px] font-bold text-brand-strong transition-[transform,background-color,box-shadow] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-highlight active:translate-y-0 active:shadow-none"
              >
                {answer.recommended_by_assistant ? "取消推荐" : "标记推荐"}
              </button>
            ) : null}
        </div>

        {showComments ? (
          <CommentList
            targetType="answer"
            targetId={answer.id}
            currentUsername={currentUsername}
            canModerate={canModerate}
          />
        ) : null}
      </div>
    </article>
  );
}
