"use client";

import { useState } from "react";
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
import { USER_ROLE } from "@/shared/constants/domain";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import { useSessionStore } from "@/shared/stores/session-store";
import { isGraduateAssistant } from "@/shared/utils/assistant";
import { redirectToLogin } from "@/shared/utils/navigation";

import { AssistantCertReviewBoard } from "./AssistantCertReviewBoard";

const METRIC_CARDS = [
  { label: "我的课程", href: "/teacher/courses" },
  { label: "待处理工单", href: "/teacher/moderation" },
  { label: "待审核问题", href: "/teacher/certify" },
  { label: "我的回答", href: "/users" },
];

// 工单 Tab 为纯组件状态（页面控件级设计说明 §3.1：不写 URL）
const CASE_TABS = [
  { key: "pending", label: "待处理" },
  { key: "history", label: "历史" },
];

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
        title="暂无调课通知"
        description="班级名单变更申请提交后会显示在这里，需教师确认后才会执行。"
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.slice(0, 5).map((item) => (
        <li key={item.request_id}>
          <Link
            href={`/teacher/courses/${item.course_id}/class-changes`}
            className="co-focusable flex items-center justify-between gap-3 rounded-md border border-line bg-canvas px-3 py-3 transition-colors duration-150 ease-standard hover:border-brand-line"
          >
            <span className="min-w-0">
              <span className="block text-[14px] font-medium text-ink">
                {item.course_name} · {item.action === "add" ? "加入" : "移出"} {item.student_count} 人
              </span>
              <span className="mt-1 block text-[12px] text-ink-subtle">
                待确认，截止 {new Date(item.expires_at).toLocaleString("zh-CN")}
              </span>
            </span>
            <span aria-hidden="true" className="text-ink-subtle">→</span>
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
        title={status === "pending" ? "暂无待处理工单" : "暂无已处理工单"}
        description="本人负责课程内的问题、回答和评论处置会显示在这里。"
      />
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/teacher/moderation?case_id=${item.id}`}
            className="co-focusable flex items-center justify-between gap-3 rounded-md border border-line px-3 py-3 transition-colors duration-150 ease-standard hover:border-brand-line"
          >
            <span className="min-w-0">
              <span className="block text-[14px] font-medium text-ink">
                工单 #{item.id} · {item.course_name}
              </span>
              <span className="mt-1 block truncate text-[12px] text-ink-subtle">
                {item.target_type} #{item.target_id} · {item.reason}
              </span>
            </span>
            <span aria-hidden="true" className="text-ink-subtle">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const METRIC_CARD_CLASS =
  "co-focusable flex items-center justify-between rounded-lg border border-line bg-canvas p-4 transition-colors duration-150 ease-standard hover:border-brand-line";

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
    <div className="grid grid-cols-2 gap-4">
      {cards.map((card) => (
        <Link
          key={card.label}
          href={card.label === "我的回答" ? `/users/${userId}` : card.href}
          className={METRIC_CARD_CLASS}
        >
          <span className="flex items-baseline gap-3">
            <span className="text-[28px] font-semibold leading-none text-ink">{card.value}</span>
            <span className="text-[14px] text-ink-muted">{card.label}</span>
          </span>
          <span aria-hidden="true" className="text-[16px] text-ink-subtle">
            →
          </span>
        </Link>
      ))}
    </div>
  );
}

// 教师工作台（页面控件级设计说明 §3.1）：指标卡 2×2 + 左 7 列工单区 + 右 5 列动态调课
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
        <div className="grid grid-cols-2 gap-4">
          {METRIC_CARDS.map((card) => (
            <div key={card.href} className="co-skeleton h-[72px] rounded-lg" />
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
    <div className="flex flex-col gap-5">
      <h2 className="text-[22px] font-semibold text-ink">教师工作台</h2>

      <TeacherMetricCards key={me.id} userId={me.id} isAssistant={isAssistant} />

      {isAssistant ? (
        <EmptyState
          title="认证助教工作区"
          description="可查看获批课程并使用教学助手；治理工单和班级名单确认仅向课程负责教师开放。"
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <section className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4 lg:col-span-7">
            <h3 className="text-[16px] font-semibold text-ink">工单区</h3>
            <TabNav tabs={CASE_TABS} active={caseTab} onChange={setCaseTab} className="border-none" />
            <TeacherCaseQueue status={caseTab === "pending" ? "pending" : "resolved"} />
          </section>

          <section className="flex flex-col gap-3 rounded-lg border border-line bg-canvas p-4 lg:col-span-5">
            <h3 className="text-[16px] font-semibold text-ink">动态调课信息</h3>
            <ClassChangeNotices />
          </section>
        </div>
      )}

      {/* 助教认证审核仅教师可见；管理员入口已迁到 /admin/assistant-certifications。 */}
      {me.role === USER_ROLE.teacher ? <AssistantCertReviewBoard /> : null}
    </div>
  );
}
