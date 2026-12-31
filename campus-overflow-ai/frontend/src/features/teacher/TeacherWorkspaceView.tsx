"use client";

import { TARGET_LABELS } from "@/features/agent-assist/moderationLabels";
import { useState, type CSSProperties } from "react";
import Link from "next/link";

import {
  fetchClassChanges,
  fetchTeacherModerationCases,
} from "@/api/governance";
import { listCourses } from "@/api/courses";
import { fetchUserAnswers } from "@/api/users";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  TabNav,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckCircleIcon,
  InboxIcon,
  MessageSquareIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { USER_ROLE } from "@/shared/constants/domain";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import { useSessionStore } from "@/shared/stores/session-store";
import { isGraduateAssistant } from "@/shared/utils/assistant";
import { redirectToLogin } from "@/shared/utils/navigation";

import { AssistantCertReviewBoard } from "./AssistantCertReviewBoard";

const METRIC_CARDS = [
  {
    label: "我的课程", href: "/teacher/courses",
    icon: BookOpenIcon, badge: "bg-brand-soft text-brand",
  },
  {
    label: "待处理工单", href: "/teacher/moderation",
    icon: InboxIcon, badge: "bg-warning-soft text-warning",
  },
  {
    label: "待审核问题", href: "/teacher/certify",
    icon: CheckCircleIcon, badge: "bg-success-soft text-success",
  },
  {
    label: "我的回答", href: "/users",
    icon: MessageSquareIcon, badge: "bg-slate-soft text-slate-ink",
  },
];

// 工单 Tab 为纯组件状态（页面控件级设计说明 §3.1：不写 URL）
const CASE_TABS = [
  { key: "pending", label: "待处理" },
  { key: "history", label: "历史" },
];

const ROW_CLASS =
  "co-focusable group flex items-center gap-3 rounded-md border border-line/80 bg-canvas/80 px-4 py-3 shadow-card transition-[border-color,box-shadow] hover:border-brand-line hover:shadow-hover";
const ARROW_CLASS =
  "size-4 shrink-0 text-ink-subtle transition-[translate,color] group-hover:text-brand motion-safe:group-hover:translate-x-0.5";

function ClassChangeNotices() {
  const state = useAsyncData(() => fetchClassChanges("pending"), []);
  const items = state.data?.items ?? [];
  if (state.isLoading) return <LoadingSkeleton variant="list" count={2} />;
  if (state.error !== null) {
    return <ErrorState message={state.error} onRetry={state.reload} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        embedded
        title="暂无调课通知"
        description="班级名单变更申请提交后会显示在这里，需教师确认后才会执行。"
      />
    );
  }
  return (
    <ul className="relative flex flex-col gap-2.5 pl-5">
      <span
        aria-hidden="true"
        className="co-timeline-track pointer-events-none absolute bottom-4 left-[6px] top-4 w-0.5 rounded-full bg-line"
      />
      {items.slice(0, 5).map((item, index) => (
        <li
          key={item.request_id}
          style={{ "--co-stagger": index } as CSSProperties}
          className="co-stagger-in relative"
        >
          <span
            aria-hidden="true"
            className="co-pulse-ring absolute -left-[18px] top-5 size-2 rounded-full bg-brand text-brand ring-4 ring-brand-soft"
          />
          <Link
            href={`/teacher/courses/${item.course_id}/class-changes?request_id=${encodeURIComponent(item.request_id)}`}
            className={`${ROW_CLASS} co-card-kinetic`}
          >
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block text-[14px] font-medium text-ink">
                {item.course_name} · {item.action === "add" ? "加入" : "移出"} {item.student_count} 人
              </span>
              <span className="mt-1 block text-[12px] text-ink-subtle">
                待确认，截止 {new Date(item.expires_at).toLocaleString("zh-CN")}
              </span>
            </span>
            <ArrowRightIcon className={ARROW_CLASS} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TeacherCaseQueue({ status }: { status: string }) {
  const state = useAsyncData(
    () => fetchTeacherModerationCases({ status, page: 1, page_size: 5 }),
    [status],
  );
  const items = state.data?.items ?? [];
  if (state.isLoading) return <LoadingSkeleton variant="list" count={3} />;
  if (state.error !== null) {
    return <ErrorState message={state.error} onRetry={state.reload} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        embedded
        title={status === "pending" ? "暂无待处理工单" : "暂无已处理工单"}
        description="本人负责课程内的问题、回答和评论处置会显示在这里。"
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map((item, index) => (
        <li
          key={item.id}
          style={{ "--co-stagger": index } as CSSProperties}
          className="co-stagger-in"
        >
          <Link
            href={`/teacher/moderation?case_id=${item.id}`}
            className={`${ROW_CLASS} co-card-kinetic`}
          >
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ring-4 ${
                status === "pending" ? "co-pulse-ring bg-warning text-warning ring-warning-soft" : "bg-success ring-success-soft"
              }`}
            />
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block text-[14px] font-medium text-ink">
                工单 #{item.id} · {item.course_name}
              </span>
              <span className="mt-1 block truncate text-[12px] text-ink-subtle">
                {TARGET_LABELS[item.target_type] ?? item.target_type} #{item.target_id} · {item.reason}
              </span>
            </span>
            <ArrowRightIcon className={ARROW_CLASS} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TeacherMetricCards({ userId, isAssistant }: { userId: number; isAssistant: boolean }) {
  const courses = useAsyncData(
    () =>
      listCourses(
        isAssistant
          ? { assistant_scope: "approved", page: 1, page_size: 1 }
          : { mine: true, page: 1, page_size: 1 },
      ),
    [userId, isAssistant],
  );
  const answers = useAsyncData(() => fetchUserAnswers(userId, 1), [userId]);
  const pendingCases = useAsyncData(
    () => isAssistant
      ? Promise.resolve({ items: [], total: 0, page: 1, page_size: 1 })
      : fetchTeacherModerationCases({ status: "pending", page: 1, page_size: 1 }),
    [isAssistant],
  );
  const cards = METRIC_CARDS
    .filter(
      (card) =>
        !isAssistant ||
        (card.href !== "/teacher/moderation" && card.href !== "/teacher/certify"),
    )
    .map((card) => {
      if (card.label === "我的课程") {
        return {
          ...card,
          label: isAssistant ? "课程列表" : card.label,
          value: courses.data === null ? "—" : String(courses.data.total),
        };
      }
      if (card.label === "我的回答") {
        return { ...card, value: answers.data === null ? "—" : String(answers.data.total) };
      }
      if (card.label === "待处理工单") {
        return {
          ...card,
          value: pendingCases.data === null ? "—" : String(pendingCases.data.total),
        };
      }
      return { ...card, value: "—" };
    });

  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${isAssistant ? "" : "lg:grid-cols-4"}`}>
      {cards.map((card, index) => (
        <Link
          key={card.label}
          href={card.label === "我的回答" ? `/users/${userId}` : card.href}
          style={{ "--co-stagger": index } as CSSProperties}
          className="co-focusable co-stagger-in group min-w-0 rounded-lg transition-[translate] duration-200 motion-safe:hover:-translate-y-0.5"
        >
          <SpotlightSurface
            ornateCorners
            className="co-surface flex h-full min-w-0 flex-col justify-between gap-4 p-4 sm:p-5 transition-[border-color,box-shadow] duration-300 group-hover:border-brand-line group-hover:shadow-hover"
          >
            <span className="relative z-10 flex items-center justify-between gap-1 text-sm font-medium text-ink-muted">
              {card.label}
              <ArrowRightIcon className={ARROW_CLASS} />
            </span>
            <span className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <span className={`[overflow-wrap:anywhere] text-3xl leading-none tracking-tight tabular-nums text-ink sm:text-4xl ${card.value === "—" ? "" : "font-editorial"}`}>
                {card.value}
              </span>
              <span className={`grid size-8 shrink-0 place-items-center rounded-md transition-transform duration-300 ease-pop motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6 sm:size-10 ${card.badge}`}>
                <card.icon className="size-5" />
              </span>
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-x-5 bottom-0 h-0.5 origin-left scale-x-0 rounded-full bg-linear-to-r from-brand via-pop-orange to-brand-line shadow-[0_0_8px_var(--color-brand-line)] transition-transform duration-500 ease-pop group-hover:scale-x-100 group-focus-visible:scale-x-100"
            />
          </SpotlightSurface>
        </Link>
      ))}
    </div>
  );
}

// 教师工作台（页面控件级设计说明 §3.1）：响应式指标卡 + 左 7 列工单区 + 右 5 列动态调课
// 登录与教师角色守卫由 src/proxy.ts 服务端完成；guest 态兜底登录引导（同 MePanel 写法）
export function TeacherWorkspaceView() {
  const me = useSessionStore((state) => state.me);
  const status = useSessionStore((state) => state.status);
  const assistantCourseIds = useSessionStore((state) => state.assistantCourseIds);
  const [caseTab, setCaseTab] = useState("pending");

  if (status === "guest") {
    return (
      <EmptyState
        title="登录后查看教师工作台"
        description="工作台指标、工单与课程管理仅教师本人可见，请先登录。"
        actionLabel="去登录"
        onAction={() => redirectToLogin("/teacher")}
      />
    );
  }

  if (me === null) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-live="polite">
        <span className="sr-only">正在加载教师工作台</span>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {METRIC_CARDS.map((card) => (
            <div key={card.href} className="co-skeleton h-28 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="co-skeleton h-64 rounded-lg lg:col-span-7" />
          <div className="co-skeleton h-64 rounded-lg lg:col-span-5" />
        </div>
      </div>
    );
  }

  // 认证助教只能进工作台/课程/教学助手，治理与认证审核入口不对其展示。
  const isAssistant = isGraduateAssistant(me, assistantCourseIds);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="co-kicker text-brand">{isAssistant ? "助教工作区" : "教学管理"}</p>
          <h2 className="co-display mt-1 text-[clamp(26px,3vw,36px)] text-ink">教师工作台</h2>
        </div>
        <p className="max-w-[46ch] text-balance text-sm leading-relaxed text-ink-subtle">
          {isAssistant ? "查看已获批协助的课程和你的回答。" : "查看课程动态，处理工单、回答认证和班级名单变更。"}
        </p>
      </div>

      <OrnateRuleDivider className="-my-2" />
      <TeacherMetricCards key={me.id} userId={me.id} isAssistant={isAssistant} />

      {isAssistant ? (
        <EmptyState
          title="认证助教工作区"
          description="可查看获批课程并使用教学助手；治理工单和班级名单确认仅向课程负责教师开放。"
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <section className="flex flex-col min-w-0 gap-4 co-surface co-ornate-frame p-4 sm:p-5 lg:col-span-7">
            <h3 className="co-heading border-b border-line pb-3 text-lg text-ink">工单区</h3>
            <TabNav tabs={CASE_TABS} active={caseTab} onChange={setCaseTab} />
            <TeacherCaseQueue status={caseTab === "pending" ? "pending" : "resolved"} />
          </section>

          <section className="flex flex-col min-w-0 gap-4 co-surface co-ornate-frame p-4 sm:p-5 lg:col-span-5">
            <h3 className="co-heading border-b border-line pb-3 text-lg text-ink">动态调课信息</h3>
            <ClassChangeNotices />
          </section>
        </div>
      )}

      {/* 助教认证审核仅教师可见；管理员入口已迁到 /admin/assistant-certifications。 */}
      {me.role === USER_ROLE.teacher ? <AssistantCertReviewBoard /> : null}
    </div>
  );
}
