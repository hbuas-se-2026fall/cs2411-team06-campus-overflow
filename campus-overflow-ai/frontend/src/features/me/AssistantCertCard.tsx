"use client";

import { useState, type CSSProperties } from "react";

import { applyCourseAssistant, fetchAllCourses } from "@/api/courses";
import { Button, Select, Toast, type ToastTone } from "@/shared/components";
import { OrnateRuleDivider, ScholarSealMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { CERT_STATUS, USER_ROLE, type CertStatus } from "@/shared/constants/domain";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { useSessionStore } from "@/shared/stores/session-store";

/**
 * 课程级助教认证申请入口（US-20 / Q-07 / R-005）。
 * 申请时选择课程；通过后仅在该课程获得助教能力。pending/approved 的课程不可重复申请，
 * 被驳回的课程可重新提交。
 */
const STATUS_VIEW: Record<CertStatus, { label: string; className: string }> = {
  none: { label: "未申请", className: "border-line bg-panel text-ink-muted" },
  pending: { label: "审核中", className: "border-warning/35 bg-warning-soft text-warning-ink" },
  approved: { label: "已通过", className: "border-success/35 bg-success-soft text-success-ink" },
  rejected: { label: "已驳回", className: "border-danger-line bg-danger-soft text-danger-ink" },
};

export function AssistantCertCard() {
  const me = useSessionStore((state) => state.me);
  const applications = useSessionStore((state) => state.assistantApplications);
  const loadMe = useSessionStore((state) => state.loadMe);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);

  // 可申请课程：服务端排除 pending/approved 并分页取全，避免首屏 100 条截断（R-005）
  const courses = useAsyncData(
    () => fetchAllCourses({ assistant_scope: "available" }),
    [me?.id ?? 0],
  );

  // 仅学生可申请（后端 require_roles("student") 同样限定）
  if (!me || me.role !== USER_ROLE.student) return null;

  // pending/approved 的课程已锁定，不能重复申请
  const lockedCourseIds = new Set(
    applications
      .filter(
        (item) =>
          item.status === CERT_STATUS.pending || item.status === CERT_STATUS.approved,
      )
      .map((item) => item.course_id),
  );
  const hasApproved = applications.some((item) => item.status === CERT_STATUS.approved);
  const courseOptions = (courses.data ?? [])
    .filter((course) => !lockedCourseIds.has(course.id))
    .map((course) => ({ value: String(course.id), label: `${course.name}（${course.code}）` }));
  const options = [
    {
      value: "",
      label: courseOptions.length > 0 ? "请选择课程" : "暂无可申请课程",
    },
    ...courseOptions,
  ];

  async function handleApply(): Promise<void> {
    const courseId = Number(selectedCourseId);
    if (!courseId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await applyCourseAssistant(courseId);
      setToast({ tone: "success", message: "申请已提交，等待课程教师审核" });
      setSelectedCourseId("");
      await loadMe();
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame group relative overflow-hidden p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ScholarSealMark
            tone={hasApproved ? "success" : "brand"}
            label="助"
            className="size-10"
          />
          <div>
            <p className="co-kicker text-brand">学术授衔</p>
            <h2 className="co-heading text-[18px] text-ink">助教认证</h2>
          </div>
        </div>
        <span className="co-ribbon-shine rounded-full border border-brand-line/70 bg-highlight px-2.5 py-0.5 font-mono text-[10px] font-bold text-ink">
          按课程授予
        </span>
      </div>

      <OrnateRuleDivider className="my-3.5" />

      <p className="text-[13px] leading-relaxed text-ink-muted">
        选择课程提交认证申请；通过后仅在该课程获得助教能力（认证优质回答、标记推荐回答）。
        同一课程审核期间或通过后不可重复申请，被驳回后可重新申请。
      </p>

      {applications.length > 0 ? (
        <ul className="mt-3.5 flex flex-col gap-1.5">
          {applications.map((item, index) => {
            const view = STATUS_VIEW[item.status];
            return (
              <li
                key={item.course_id}
                style={{ "--co-stagger": index } as CSSProperties}
                className="co-stagger-in flex items-center justify-between gap-3 rounded-[10px] border border-line/85 bg-panel/60 px-3 py-2 transition-colors duration-200 hover:border-brand-line/65 hover:bg-highlight-soft/80"
              >
                <span className="min-w-0 truncate text-[13px] font-medium text-ink">
                  {item.course_name}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${view.className}`}
                >
                  {view.label}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {toast ? (
        <div className="mt-3">
          <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Select
          label="申请课程"
          value={selectedCourseId}
          onChange={(event) => setSelectedCourseId(event.target.value)}
          options={options}
          disabled={courses.isLoading || courseOptions.length === 0}
          hint={
            courseOptions.length === 0
              ? "暂无可申请的课程（可能已全部提交或等待审核）。"
              : undefined
          }
        />
        <Button
          onClick={() => void handleApply()}
          isLoading={isSubmitting}
          disabled={!selectedCourseId || isSubmitting}
          className="co-btn-sheen shrink-0"
        >
          申请该课程
        </Button>
      </div>
      {courses.error !== null ? (
        <p className="mt-2 text-[12px] text-danger-ink">课程列表加载失败：{courses.error}</p>
      ) : null}
    </SpotlightSurface>
  );
}
