"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

import { ApiError } from "@/api/client";
import { fetchCourseDetail, joinCourse, leaveCourse } from "@/api/courses";
import { KnowledgeTreeAside } from "@/features/courses/KnowledgeTreeAside";
import { QuestionList } from "@/features/questions/QuestionList";
import { ConfirmDialog, ErrorState, LoadingSkeleton, TagChip } from "@/shared/components";
import { CourseDisciplinePattern, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import {
  ArrowRightIcon,
  BookOpenIcon,
  GraduationCapIcon,
  MessageSquareIcon,
  TagIcon,
  UsersIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLGildedBackdrop } from "@/shared/components/WebGLScenes";
import { USER_ROLE } from "@/shared/constants/domain";
import { useSessionStore } from "@/shared/stores/session-store";
import type { CourseAggregates, CourseDetail } from "@/shared/types/course";
import type { QuestionSort } from "@/shared/types/question";

type LoadStatus = "loading" | "ready" | "error";

const DISCIPLINE_TONES = [
  "bg-brand-soft/75 text-brand",
  "bg-success-soft/75 text-success",
  "bg-slate-soft/85 text-slate-accent",
  "bg-warning-soft/80 text-warning",
] as const;

/** 四聚合区块用的雕花展卡 */
function AggBlock({
  title,
  stagger = 0,
  icon,
  children,
}: {
  title: string;
  stagger?: number;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      style={{ "--co-stagger": stagger } as CSSProperties}
      className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-brand-line/60 bg-brand-soft/70 text-brand">
          {icon}
        </span>
        <h2 className="co-heading text-[15px] text-ink">{title}</h2>
      </div>
      <OrnateRuleDivider className="mt-2.5" />
      <div className="mt-3">{children}</div>
    </SpotlightSurface>
  );
}

function QuestionLinks({ items }: { items: CourseAggregates["hot_questions"] }) {
  if (items.length === 0) {
    return <p className="text-[12px] text-ink-subtle">暂无</p>;
  }

  return (
    <ol className="flex flex-col gap-1.5">
      {items.slice(0, 5).map((item, index) => (
        <li
          key={item.id}
          style={{ "--co-stagger": index } as CSSProperties}
          className="co-stagger-in"
        >
          <Link
            href={`/questions/${item.id}`}
            className="co-focusable group/link flex items-start gap-2 rounded-[10px] border border-transparent px-2.5 py-2 text-[13px] text-ink transition-[transform,background-color,border-color,color] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line/60 hover:bg-highlight-soft/85 hover:text-brand"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-line bg-panel font-mono text-[10px] font-bold text-ink-muted transition-colors group-hover/link:border-brand-line group-hover/link:bg-brand-soft group-hover/link:text-brand-strong"
            >
              {index + 1}
            </span>
            <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{item.title}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** 课程详情（P-S03）：学科典籍展幅 + 四聚合区块 + 课程问答区 + 加入/退出课程 */
export function CourseDetailView({
  courseId,
  initialKeyword = "",
  initialSort = "latest",
  initialUnresolved = false,
  initialPage = 1,
}: {
  courseId: number;
  initialKeyword?: string;
  initialSort?: QuestionSort;
  initialUnresolved?: boolean;
  initialPage?: number;
}) {
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const role = useSessionStore((state) => state.me?.role);
  const loadMe = useSessionStore((state) => state.loadMe);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // 先让出一次微任务：避免在 effect 中同步 setState（react-hooks/set-state-in-effect）
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const result = await fetchCourseDetail(courseId);
        if (cancelled) return;
        setDetail(result);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, reloadToken]);

  async function handleJoin() {
    setPending(true);
    setActionError(null);
    try {
      await joinCourse(courseId);
      setDetail((current) => (current ? { ...current, joined: true, can_post: true } : current));
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "加入课程失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  async function handleLeave() {
    setConfirmLeave(false);
    setPending(true);
    setActionError(null);
    try {
      await leaveCourse(courseId);
      setDetail((current) => (current ? { ...current, joined: false, can_post: current.is_owner === true } : current));
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "退出课程失败，请稍后重试");
    } finally {
      setPending(false);
    }
  }

  if (status === "loading") {
    return <LoadingSkeleton variant="detail" count={3} />;
  }

  if (status === "error" || !detail) {
    return (
      <ErrorState
        message="课程详情加载失败，请检查网络后重试。"
        onRetry={() => setReloadToken((token) => token + 1)}
      />
    );
  }

  const { aggregates } = detail;
  // 后端当前把 frequent_questions 与 hot_questions 返回同一份列表，避免页面出现两块重复内容
  const frequentDistinct =
    aggregates.frequent_questions.length > 0 &&
    aggregates.frequent_questions[0]?.id !== aggregates.hot_questions[0]?.id;
  // 加入/退出接口只允许学生角色（courses/router.py require_roles("student")），其他角色不渲染入口
  const canJoin = role === USER_ROLE.student;
  const canPost = detail.can_post === true;
  const disciplineTone = DISCIPLINE_TONES[Math.abs(detail.id) % 4];

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex items-center gap-1.5 text-[12px] text-ink-subtle" aria-label="面包屑">
        <Link href="/courses" className="co-focusable transition-colors hover:text-brand">
          课程列表
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink-muted">{detail.name}</span>
      </nav>

      {/* 学科典籍展幅：鎏金卷草四角 + 学科几何纹章 + 编辑级指标跃动 */}
      <SpotlightSurface
        as="section"
        tone="paper"
        filigree
        className="co-surface co-filigree-card co-curved-bevel co-stagger-in group relative overflow-hidden rounded-[18px]"
      >
        <WebGLGildedBackdrop tone="gilded" />
        <div className={`relative z-[1] h-16 overflow-hidden px-6 pb-3 ${disciplineTone}`}>
          <CourseDisciplinePattern
            variant={detail.id}
            className="absolute inset-y-0 right-0 h-full w-[280px]"
          />
          <div className="relative flex h-full flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-current/25 bg-canvas/85 px-2.5 py-0.5 font-mono text-[12px] font-bold tabular-nums">
              <BookOpenIcon className="size-3.5" />
              {detail.code}
            </span>
            {detail.semester ? (
              <span className="rounded-full border border-current/20 bg-canvas/75 px-2.5 py-0.5 text-[11px] font-semibold">
                {detail.semester}
              </span>
            ) : null}
            {detail.joined ? (
              <span className="co-ribbon-shine rounded-full border border-success/35 bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-ink">
                已加入课程
              </span>
            ) : null}
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 640 20"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 -bottom-px h-4 w-full"
          >
            <path
              d="M0 14 Q180 0 360 11 T640 8 L640 20 L0 20 Z"
              fill="color-mix(in srgb, white 78%, var(--color-canvas))"
            />
          </svg>
        </div>

        <div className="relative z-[1] p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
                <span aria-hidden="true" className="inline-block size-1.5 rotate-45 bg-pop-orange" />
                学科典籍专区
              </p>
              <h1 className="co-display mt-1 text-[clamp(26px,3vw,34px)] text-ink">{detail.name}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-subtle">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <GraduationCapIcon className="size-4 text-brand" />
                  授课：{detail.teacher_name}
                </span>
              </p>
              {detail.description ? (
                <p className="mt-3 max-w-[720px] text-[14px] leading-[1.75] text-ink-muted">
                  {detail.description}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              {canPost ? (
                <Link
                  href={`/questions/new?course_id=${courseId}`}
                  className="co-focusable co-btn-sheen inline-flex items-center gap-1.5 rounded-[10px] border border-brand-strong/20 bg-brand px-4 py-2.5 text-[13px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-hover active:translate-y-0.5 active:shadow-none"
                >
                  我要提问
                  <ArrowRightIcon className="size-3.5" />
                </Link>
              ) : null}
              {canJoin && detail.joined ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmLeave(true)}
                  className="co-focusable cursor-pointer rounded-[10px] border border-line bg-canvas px-4 py-2.5 text-[13px] font-medium text-ink transition-[transform,background-color,border-color] duration-150 ease-standard hover:-translate-y-0.5 hover:border-brand-line hover:bg-panel disabled:cursor-not-allowed disabled:text-ink-subtle"
                >
                  退出课程
                </button>
              ) : null}
              {canJoin && !detail.joined ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void handleJoin()}
                  className="co-focusable co-btn-sheen cursor-pointer rounded-[10px] border border-brand-strong/20 bg-brand px-4 py-2.5 text-[13px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-hover active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:bg-panel disabled:text-ink-subtle disabled:shadow-none"
                >
                  加入课程
                </button>
              ) : null}
            </div>
          </div>

          <OrnateRuleDivider className="mt-5" />

          <dl className="mt-4 grid grid-cols-3 gap-2.5 sm:max-w-[440px]">
            <div className="rounded-[10px] border border-line/80 bg-highlight-soft/75 px-3 py-2 text-center">
              <dd className="co-number-rise font-display text-[22px] font-black leading-none tabular-nums text-ink">
                {aggregates.hot_questions.length}
              </dd>
              <dt className="mt-1 text-[11px] font-medium text-ink-subtle">热门议题</dt>
            </div>
            <div className="rounded-[10px] border border-line/80 bg-brand-soft/65 px-3 py-2 text-center">
              <dd className="co-number-rise font-display text-[22px] font-black leading-none tabular-nums text-brand-strong">
                {aggregates.tags.length}
              </dd>
              <dt className="mt-1 text-[11px] font-medium text-ink-subtle">知识标签</dt>
            </div>
            <div className="rounded-[10px] border border-line/80 bg-panel/75 px-3 py-2 text-center">
              <dd className="co-number-rise font-display text-[22px] font-black leading-none tabular-nums text-ink">
                {aggregates.active_users.length}
              </dd>
              <dt className="mt-1 text-[11px] font-medium text-ink-subtle">活跃学者</dt>
            </div>
          </dl>

          {actionError ? <p className="mt-3 text-[13px] text-danger-ink">{actionError}</p> : null}
          {!canPost ? (
            <p className="mt-3 text-[12px] text-ink-subtle">
              加入课程后可以在这门课程下提问。
            </p>
          ) : null}
        </div>
      </SpotlightSurface>

      <div className="flex flex-col gap-6 lg:flex-row">
        <div
          style={{ "--co-stagger": 1 } as CSSProperties}
          className="co-stagger-in min-w-0 flex-1"
        >
          <QuestionList
            courseId={courseId}
            initialKeyword={initialKeyword}
            initialSort={initialSort}
            initialUnresolved={initialUnresolved}
            initialPage={initialPage}
            title="课程问答"
            headingLevel="h2"
            basePath={`/courses/${courseId}`}
          />
        </div>

        <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[320px]">
          <AggBlock title="热门问题" stagger={1} icon={<MessageSquareIcon className="size-3.5" />}>
            <QuestionLinks items={aggregates.hot_questions} />
          </AggBlock>

          {frequentDistinct ? (
            <AggBlock title="高频问题" stagger={2} icon={<BookOpenIcon className="size-3.5" />}>
              <QuestionLinks items={aggregates.frequent_questions} />
            </AggBlock>
          ) : null}

          <AggBlock title="课程标签" stagger={3} icon={<TagIcon className="size-3.5" />}>
            {aggregates.tags.length === 0 ? (
              <p className="text-[12px] text-ink-subtle">暂无</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {aggregates.tags.slice(0, 8).map((tag, index) => (
                  <Link
                    key={tag.id}
                    href={`/tags/${tag.id}`}
                    style={{ "--co-stagger": index } as CSSProperties}
                    className="co-focusable co-stagger-in inline-block rounded-full transition-transform duration-200 ease-pop hover:-translate-y-0.5"
                  >
                    <TagChip label={tag.name} />
                  </Link>
                ))}
              </div>
            )}
          </AggBlock>

          <AggBlock title="活跃用户" stagger={4} icon={<UsersIcon className="size-3.5" />}>
            {aggregates.active_users.length === 0 ? (
              <p className="text-[12px] text-ink-subtle">暂无</p>
            ) : (
              <ol className="flex flex-col gap-1.5">
                {aggregates.active_users.slice(0, 5).map((member, index) => (
                  <li
                    key={member.user_id}
                    style={{ "--co-stagger": index } as CSSProperties}
                    className="co-stagger-in flex items-center justify-between gap-2 rounded-[8px] border border-transparent px-2 py-1.5 transition-[background-color,border-color,transform] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line/50 hover:bg-highlight-soft/80"
                  >
                    <Link
                      href={`/users/${member.user_id}`}
                      className="co-focusable min-w-0 flex-1 truncate text-[13px] font-medium text-ink transition-colors hover:text-brand"
                    >
                      {member.username}
                    </Link>
                    <span className="shrink-0 rounded-full border border-line bg-panel px-2 py-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                      {member.activity_count} 次参与
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </AggBlock>

          <KnowledgeTreeAside courseId={courseId} />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        busy={pending}
        title="确认退出这门课程？"
        description="退出后需要重新加入，才能在这门课程下提问。"
        confirmLabel="确认退出"
        danger
        onConfirm={() => void handleLeave()}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  );
}
