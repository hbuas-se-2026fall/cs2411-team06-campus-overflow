"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { recommendAnswer } from "@/api/answers";
import { ApiError } from "@/api/client";
import { fetchCourseDetail } from "@/api/courses";
import {
  acceptAnswer,
  certifyAnswer,
  createAnswer,
  fetchQuestionDetail,
  uncertifyAnswer,
  vote,
} from "@/api/questions";
import { Avatar, EmptyState, ErrorState, LoadingSkeleton, Pagination, StatusBadge, TagChip } from "@/shared/components";
import { MarkdownBody } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ClockIcon, EyeIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { ANSWER_SORTS, QUESTION_STATUS, USER_ROLE } from "@/shared/constants/domain";
import { useSessionStore } from "@/shared/stores/session-store";
import type { AnswerSort, QuestionDetail } from "@/shared/types/question";
import { canAssistCourse, isGraduateAssistant } from "@/shared/utils/assistant";
import { isAuthorOf } from "@/shared/utils/ownership";
import { previewVote } from "@/shared/utils/vote";
import { formatRelativeTime } from "@/shared/utils/format";
import { SuggestTagsCard } from "@/features/agent-assist/SuggestTagsCard";

import { AnswerCard } from "./AnswerCard";
import { AnswerForm } from "./AnswerForm";
import { AiAnswerCard } from "./AiAnswerCard";
import { CommentList } from "./CommentList";
import { RelatedQuestions } from "./RelatedQuestions";
import { VoteControl } from "./VoteControl";
import { ANSWER_PAGE_SIZE, useAnswerPagination } from "./useAnswerPagination";

type LoadStatus = "loading" | "ready" | "error";

// 排序取值必须来自常量（对齐后端 Query pattern）；标签不叫「已采纳」以免与回答徽标撞词
const ANSWER_SORT_LABELS: Record<AnswerSort, string> = {
  latest: "最新",
  votes: "票数",
  accepted: "已采纳优先",
};

export function QuestionDetailView({
  questionId,
  notice,
  initialSort = "latest",
}: {
  questionId: number;
  notice?: string;
  /** 回答区初始排序：详情页 URL ?sort= 由服务端解析后回填 */
  initialSort?: AnswerSort;
}) {
  const currentUser = useSessionStore((state) => state.me);
  const assistantCourseIds = useSessionStore((state) => state.assistantCourseIds);
  const loadSession = useSessionStore((state) => state.loadMe);

  const [detail, setDetail] = useState<QuestionDetail | null>(null);
  const [courseName, setCourseName] = useState<string | null>(null);
  const [courseOwnership, setCourseOwnership] = useState<{ courseId: number; userId?: number; isOwner: boolean } | null>(null);
  const [answerSort, setAnswerSort] = useState<AnswerSort>(initialSort);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [actionError, setActionError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(notice ?? null);
  const [reloadToken, setReloadToken] = useState(0);
  const answerPage = useAnswerPagination(
    questionId, answerSort, reloadToken, String(currentUser?.id ?? currentUser?.username ?? ""),
    status === "ready" && detail?.id === questionId,
  );
  const { answers, setAnswers } = answerPage;

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve(); // 避免在 effect 内同步 setState
      if (cancelled) return;
      setStatus("loading");
      try {
        const question = await fetchQuestionDetail(questionId);
        if (cancelled) return;
        setDetail(question);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [questionId, reloadToken]);

  // 课程详情只补认证资格，问题课程名称直接取正式字段。
  useEffect(() => {
    if (!detail) return;
    let cancelled = false;
    void (async () => {
      try {
        const course = await fetchCourseDetail(detail.course_id);
        if (cancelled) return;
        setCourseName(detail.course_name || course.name);
        setCourseOwnership({ courseId: detail.course_id, userId: currentUser?.id, isOwner: course.is_owner === true });
      } catch {
        if (!cancelled) {
          setCourseName(null);
          setCourseOwnership(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [detail, currentUser?.id]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  // 乐观更新：先改本地，失败回滚并提示（设计系统 §5）
  async function handleQuestionVote(value: 1 | -1) {
    if (!detail) return;
    const snapshot = { score: detail.vote_score, myVote: detail.my_vote };
    const preview = previewVote(snapshot.score, snapshot.myVote, value);
    setDetail({ ...detail, vote_score: preview.score, my_vote: preview.myVote });
    setActionError(null);
    try {
      const result = await vote("question", detail.id, value);
      setDetail((current) =>
        current ? { ...current, vote_score: result.vote_score, my_vote: result.my_vote } : current,
      );
    } catch (caught) {
      setDetail((current) =>
        current ? { ...current, vote_score: snapshot.score, my_vote: snapshot.myVote } : current,
      );
      setActionError(caught instanceof ApiError ? caught.message : "投票失败，请稍后重试");
    }
  }

  async function handleAnswerVote(answerId: number, value: 1 | -1) {
    const target = answers.find((item) => item.id === answerId);
    if (!target) return;
    const snapshot = { score: target.vote_score, myVote: target.my_vote };
    const preview = previewVote(snapshot.score, snapshot.myVote, value);
    setAnswers((items) =>
      items.map((item) =>
        item.id === answerId
          ? { ...item, vote_score: preview.score, my_vote: preview.myVote }
          : item,
      ),
    );
    setActionError(null);
    try {
      const result = await vote("answer", answerId, value);
      setAnswers((items) =>
        items.map((item) =>
          item.id === answerId
            ? { ...item, vote_score: result.vote_score, my_vote: result.my_vote }
            : item,
        ),
      );
    } catch (caught) {
      setAnswers((items) =>
        items.map((item) =>
          item.id === answerId
            ? { ...item, vote_score: snapshot.score, my_vote: snapshot.myVote }
            : item,
        ),
      );
      setActionError(caught instanceof ApiError ? caught.message : "投票失败，请稍后重试");
    }
  }

  async function handleAccept(answerId: number) {
    setActionError(null);
    try {
      await acceptAnswer(answerId);
      setBanner("已采纳该回答，问题状态变为「已解决」");
      reload();
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "采纳失败，请稍后重试");
    }
  }

  async function handleCreateAnswer(body: string) {
    await createAnswer(questionId, body);
    setBanner("回答已发布");
    reload();
  }

  async function handleCertify(answerId: number, certified: boolean) {
    setActionError(null);
    try {
      if (certified) {
        await certifyAnswer(answerId);
        setBanner("已认证为优质内容");
      } else {
        await uncertifyAnswer(answerId);
        setBanner("已取消优质内容认证");
      }
      reload();
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "认证操作失败，请稍后重试");
    }
  }

  async function handleRecommend(answerId: number, recommended: boolean) {
    setActionError(null);
    try {
      await recommendAnswer(answerId, recommended);
      setBanner(recommended ? "已标记为助教推荐" : "已取消助教推荐");
      reload();
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "推荐操作失败，请稍后重试");
    }
  }

  if (status === "loading") {
    return (
      <div className="flex flex-col gap-4">
        <LoadingSkeleton variant="detail" count={2} />
        <LoadingSkeleton variant="list" count={2} />
      </div>
    );
  }

  if (status === "error" || !detail) {
    return <ErrorState message="问题加载失败，可能已被删除或网络异常。" onRetry={reload} />;
  }

  const isAsker = isAuthorOf(currentUser?.username, detail.author);
  const isCourseTeacher =
    currentUser?.role === USER_ROLE.teacher &&
    courseOwnership?.courseId === detail.course_id &&
    courseOwnership?.userId === currentUser.id && courseOwnership.isOwner;
  // 助教能力按课程（R-005）：学生 + 研究生 + 本问题所属课程已获批，后端 service 二次校验
  const canRecommend =
    !!currentUser &&
    isGraduateAssistant(currentUser, assistantCourseIds) &&
    canAssistCourse(assistantCourseIds, detail.course_id);
  const canCertify = currentUser?.role === USER_ROLE.admin || isCourseTeacher || canRecommend;
  const resolved =
    detail.status === QUESTION_STATUS.resolved || detail.accepted_answer_id !== null;

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="面包屑" className="flex flex-wrap items-center gap-2 text-[12px] text-ink-subtle">
        <Link href="/" className="co-focusable rounded-full border border-line bg-panel px-2.5 py-0.5 font-medium text-ink-muted hover:border-brand-line hover:text-brand">
          问题广场
        </Link>
        <span aria-hidden="true" className="text-brand-line">/</span>
        <span className="rounded-full border border-brand-line bg-brand-soft px-2.5 py-0.5 font-medium text-brand-strong">
          {detail.course_name || courseName || `课程 ${detail.course_id}`}
        </span>
      </nav>

      {banner ? (
        <p className="flex items-center justify-between gap-3 rounded-[8px] border border-success bg-success-soft px-4 py-2.5 text-[13px] font-bold text-success-ink">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="co-focusable cursor-pointer rounded-[4px] border border-line bg-canvas px-2 py-0.5 text-[11px] font-bold text-ink hover:bg-highlight"
          >
            关闭
          </button>
        </p>
      ) : null}

      {actionError ? (
        <p role="alert" className="rounded-[8px] border border-danger bg-danger-soft px-4 py-2.5 text-[13px] font-bold text-danger-ink">
          {actionError}
        </p>
      ) : null}

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <SpotlightSurface
            as="article"
            tone="paper"
            filigree
            className="co-surface co-filigree-card group relative overflow-hidden p-6 pl-7"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-4 left-0 z-[2] w-[3px] rounded-r-full bg-brand/80 transition-colors duration-200 group-hover:bg-brand"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-6 left-[5px] z-[2] w-px rounded-full bg-brand-line transition-colors duration-200 group-hover:bg-pop-orange/80"
            />
            <div className="relative z-[1]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="co-kicker mb-2 inline-flex items-center gap-1.5 text-brand">
                    <span aria-hidden="true" className="size-1.5 rotate-45 bg-pop-orange" />
                    问题详情
                  </p>
                  <h1 className="co-display text-[32px] leading-[1.15] text-ink">{detail.title}</h1>
                </div>
                <span className={resolved ? "inline-flex rounded-full ring-2 ring-success/20" : "inline-flex"}>
                  <StatusBadge
                    tone={resolved ? "done" : "open"}
                    label={resolved ? "已解决" : "未解决"}
                  />
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] font-medium text-ink-subtle">
                <Avatar name={detail.author} size="sm" className="border-brand-line bg-brand-soft text-brand-strong" />
                <Link
                  href={`/users/${detail.author_id}`}
                  className="co-focusable font-bold text-ink-muted transition-colors hover:text-brand"
                >
                  {detail.author}
                </Link>
                <span aria-hidden="true" className="size-1 rotate-45 bg-brand-line" />
                <span className="inline-flex items-center gap-1">
                  <ClockIcon className="size-3.5" />
                  {formatRelativeTime(detail.created_at)}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <EyeIcon className="size-3.5" />
                  {detail.view_count} 浏览
                </span>
                {isAsker ? (
                  <>
                    <span aria-hidden="true" className="font-mono text-brand">/</span>
                    <Link
                      href={`/questions/${detail.id}/edit`}
                      className="co-focusable rounded-[4px] border border-line bg-canvas px-1.5 py-0.5 font-bold text-ink transition-colors hover:border-brand-line hover:bg-highlight"
                    >
                      编辑
                    </Link>
                  </>
                ) : null}
              </div>

              {detail.tags.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detail.tags.map((tag) => (
                    <TagChip key={tag.id} label={tag.name} />
                  ))}
                </div>
              ) : null}

              <OrnateRuleDivider className="mt-5" />

              <div className="mt-5 flex items-start gap-4">
                <VoteControl
                  score={detail.vote_score}
                  myVote={detail.my_vote}
                  label="问题票数"
                  onVote={(value) => void handleQuestionVote(value)}
                />
                <div className="min-w-0 flex-1">
                  <MarkdownBody content={detail.body} />
                </div>
              </div>
            </div>
          </SpotlightSurface>

          <SuggestTagsCard
            questionId={detail.id}
            questionTitle={detail.title}
            questionBody={detail.body}
            courseId={detail.course_id}
            existingTags={detail.tags}
            onApplied={() => {
              setBanner("标签已更新");
              reload();
            }}
          />

          <OrnateRuleDivider />

          <section className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="co-heading inline-flex items-center gap-2 text-[20px] text-ink">
                <span aria-hidden="true" className="size-1.5 rotate-45 bg-brand" />
                {answerPage.status === "ready" ? `${answerPage.total} 个回答` : "回答"}
              </h2>
              <div className="flex items-center gap-1 rounded-[8px] border border-line bg-panel/90 p-1 shadow-[inset_0_1px_2px_rgb(20_20_19/4%)]">
                {ANSWER_SORTS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAnswerSort(value)}
                    aria-pressed={answerSort === value}
                    className={`co-focusable relative cursor-pointer rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-all duration-200 ease-pop ${
                      answerSort === value
                        ? "co-tab-active bg-canvas font-semibold text-brand-strong shadow-card ring-1 ring-brand-line/60"
                        : "text-ink-muted hover:bg-canvas/70 hover:text-ink"
                    }`}
                  >
                    {ANSWER_SORT_LABELS[value]}
                    {answerSort === value ? (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2.5 bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-brand via-pop-orange to-brand"
                      />
                    ) : null}
                  </button>
                ))}
              </div>
            </div>

            {answerPage.targetMissing ? (
              <p role="status" className="text-[13px] text-ink-muted">目标回答不存在或已删除，已显示第一页回答。</p>
            ) : null}
            {answerPage.status === "loading" ? (
              <LoadingSkeleton variant="list" count={2} />
            ) : answerPage.status === "error" ? (
              <ErrorState message="回答加载失败，请稍后重试。" onRetry={reload} />
            ) : answers.length === 0 ? (
              <EmptyState
                title="还没有人回答"
                description="把你的思路写下来，帮同学也帮自己。"
              />
            ) : (
              <ul className="flex flex-col gap-3.5">
                {answers.map((answer, index) => (
                  <li
                    key={answer.id}
                    className="co-stagger-in"
                    style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
                  >
                    <AnswerCard
                      answer={answer}
                      canAccept={isAsker}
                      onAccept={(id) => void handleAccept(id)}
                      onVote={(id, value) => void handleAnswerVote(id, value)}
                      canCertify={canCertify && (!answer.author_role || answer.author_role === "student")
                        && !(canRecommend && isAuthorOf(currentUser?.username, answer.author))}
                      certificationSource={canRecommend ? "assistant" : "teacher"}
                      onCertify={(id, certified) => void handleCertify(id, certified)}
                      canRecommend={canRecommend}
                      onRecommend={(id, recommended) => void handleRecommend(id, recommended)}
                      currentUsername={currentUser?.username}
                      canModerate={currentUser?.role === USER_ROLE.admin}
                    />
                  </li>
                ))}
              </ul>
            )}

            {answerPage.status === "ready" && answerPage.total > ANSWER_PAGE_SIZE ? (
              <Pagination page={answerPage.page} pageSize={ANSWER_PAGE_SIZE} total={answerPage.total} onChange={answerPage.changePage} />
            ) : null}

            {currentUser ? (
              <AiAnswerCard
                key={detail.id}
                questionId={detail.id}
                canRetry={isAsker || currentUser.role === USER_ROLE.teacher || currentUser.role === USER_ROLE.admin}
                canAccept={isAsker && detail.accepted_answer_id === null}
                acceptedAnswerId={detail.accepted_answer_id}
                onAccept={handleAccept}
                currentUsername={currentUser?.username}
                canModerate={currentUser?.role === USER_ROLE.admin}
              />
            ) : null}

            <AnswerForm onSubmit={handleCreateAnswer} />
          </section>

          <OrnateRuleDivider />

          <CommentList
            key={detail.id}
            targetType="question"
            targetId={detail.id}
            currentUsername={currentUser?.username}
            canModerate={currentUser?.role === USER_ROLE.admin}
          />
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[280px]">
          <SpotlightSurface
            as="section"
            ornateCorners
            className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-5"
            style={{ "--co-stagger": 1 } as CSSProperties}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-3 left-0 z-[2] w-[3px] rounded-r-full bg-brand-line transition-colors duration-200 group-hover:bg-brand"
            />
            <div className="relative z-[1]">
              <p className="co-kicker inline-flex items-center gap-1.5 text-ink-subtle">
                <span aria-hidden="true" className="size-1 rotate-45 bg-brand" />
                提问者
              </p>
              <Link
                href={`/users/${detail.author_id}`}
                className="co-focusable group/author mt-3 inline-flex items-center gap-2.5 text-[16px] font-medium text-ink transition-colors hover:text-brand"
              >
                <Avatar name={detail.author} size="md" className="border-brand-line bg-brand-soft text-brand-strong" />
                {detail.author}
                <span
                  aria-hidden="true"
                  className="inline-block font-sans text-[13px] text-ink-subtle transition-transform duration-200 ease-pop group-hover/author:translate-x-1 group-hover/author:text-brand"
                >
                  →
                </span>
              </Link>
              <OrnateRuleDivider className="mt-4" />
              <div className="mt-3 flex flex-col gap-2 text-[12px] text-ink-muted">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-subtle">发布时间</span>
                  <span className="font-medium">{formatRelativeTime(detail.created_at)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-subtle">当前状态</span>
                  <span className={resolved ? "font-semibold text-success-ink" : "font-semibold text-warning-ink"}>
                    {resolved ? "已有采纳方案" : "持续讨论中"}
                  </span>
                </div>
              </div>
            </div>
          </SpotlightSurface>
          <RelatedQuestions questionId={detail.id} />
        </aside>
      </div>
    </div>
  );
}

/** 无效问题 id / 内容缺失占位（详情页与编辑页的页面壳共用） */
export function QuestionMissing() {
  const router = useRouter();
  return (
    <EmptyState
      title="内容不存在或已删除"
      description="该问题可能已被作者删除，或链接有误。"
      actionLabel="返回问题广场"
      onAction={() => router.push("/")}
    />
  );
}
