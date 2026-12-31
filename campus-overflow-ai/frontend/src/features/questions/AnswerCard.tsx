"use client";

import { useState } from "react";

import { MarkdownBody } from "@/shared/components";
import { ScholarSealMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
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
  const isAccepted = answer.is_accepted;
  const isCertified = certificationSource === "assistant"
    ? answer.certified_by_assistant === true : answer.certified_by_teacher;

  return (
    <SpotlightSurface
      as="article"
      id={`answer-${answer.id}`}
      ornateCorners
      filigree={isAccepted}
      tone={isAccepted ? "gilded" : "paper"}
      className={`co-surface group relative overflow-hidden p-5 transition-[border-color,box-shadow] duration-200 ease-standard hover:border-brand-line hover:shadow-hover ${
        isAccepted
          ? "co-filigree-card border-success/45 bg-gradient-to-br from-success-soft/45 via-canvas to-highlight-soft/35"
          : "co-ornate-frame"
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-4 left-0 z-[2] w-[3px] rounded-r-full transition-colors duration-200 ${
          isAccepted ? "bg-success" : "bg-brand-line/70 group-hover:bg-brand"
        }`}
      />
      {isAccepted ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 z-0 size-36 rounded-full bg-success/12 blur-2xl"
        />
      ) : null}

      <div className="relative z-[1] flex items-start gap-4">
        <VoteControl
          score={answer.vote_score}
          myVote={answer.my_vote}
          label={`回答 ${answer.id} 的票数`}
          onVote={(value) => onVote(answer.id, value)}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
              {isAccepted ? (
                <span className="co-ribbon-shine inline-flex items-center gap-1 rounded-[5px] border border-success/40 bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success-ink shadow-xs">
                  已采纳
                </span>
              ) : null}
              {answer.recommended_by_assistant ? (
                <span className="rounded-[5px] border border-brand-line bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-strong">
                  助教推荐
                </span>
              ) : null}
              {answer.certified_by_teacher ? (
                <span className="rounded-[5px] border border-brand-line/70 bg-highlight px-2 py-0.5 text-[11px] font-bold text-ink">
                  教师/管理员认证
                </span>
              ) : null}
              {answer.certified_by_assistant ? (
                <span className="rounded-[5px] border border-brand-line bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-strong">
                  助教认证
                </span>
              ) : null}
              <span className="font-bold text-ink-muted">{answer.author}</span>
              <span aria-hidden="true" className="size-1 rotate-45 bg-brand/60" />
              <span>{formatRelativeTime(answer.created_at)}</span>
            </div>

            {isAccepted ? (
              <ScholarSealMark tone="success" label="采" className="size-10 shrink-0" />
            ) : null}
          </div>

          <div className="mt-3">
            <MarkdownBody content={answer.body} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-3">
            <button
              type="button"
              onClick={() => setShowComments((current) => !current)}
              aria-expanded={showComments}
              className="co-focusable cursor-pointer rounded-[8px] border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink shadow-xs transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:bg-panel hover:shadow-card active:scale-[0.98]"
            >
              {showComments ? "收起评论" : "评论"}
            </button>
            {canAccept && !isAccepted ? (
              <button
                type="button"
                onClick={() => onAccept(answer.id)}
                className="co-focusable cursor-pointer rounded-[8px] border border-success/40 bg-success-soft px-3 py-1.5 text-[13px] font-medium text-success-ink shadow-xs transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-success hover:shadow-card active:scale-[0.98]"
              >
                采纳这个回答
              </button>
            ) : null}
            {canCertify ? (
              <button
                type="button"
                onClick={() => onCertify?.(answer.id, !isCertified)}
                className="co-focusable cursor-pointer rounded-[8px] border border-brand-line bg-brand-soft px-3 py-1.5 text-[13px] font-medium text-brand-strong shadow-xs transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand hover:shadow-card active:scale-[0.98]"
              >
                {isCertified ? "取消认证" : "认证优质内容"}
              </button>
            ) : null}
            {/* 助教推荐（US-20 / E-13）：仅助教能力位渲染，标记与采纳互不影响 */}
            {canRecommend ? (
              <button
                type="button"
                onClick={() => onRecommend?.(answer.id, !answer.recommended_by_assistant)}
                className="co-focusable cursor-pointer rounded-[8px] border border-brand-line bg-brand-soft px-3 py-1.5 text-[13px] font-medium text-brand-strong shadow-xs transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand hover:shadow-card active:scale-[0.98]"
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
      </div>
    </SpotlightSurface>
  );
}
