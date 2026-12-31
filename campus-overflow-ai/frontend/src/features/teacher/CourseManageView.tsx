"use client";

import Link from "next/link";
import { useState } from "react";

import { fetchCourseDetail, updateCourse } from "@/api/courses";
import {
  Button,
  ErrorState,
  ForbiddenNotice,
  LoadingSkeleton,
  TabNav,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { USER_ROLE } from "@/shared/constants/domain";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { useSessionStore } from "@/shared/stores/session-store";
import type { CourseDetail } from "@/shared/types/course";

import { CourseFormModal, type CourseFormValues } from "./CourseFormModal";
import {
  MembersTab,
  QuestionsTab,
  SettingsTab,
  TagsTab,
  type ShowToast,
} from "./CourseManageParts";

// 课程管理详情（页面控件级设计说明 §3.3）：头卡操作行（编辑/跨端查看/删除）+ 四个 Tab
// 权限：仅负责教师与管理员（后端 ensure_can_manage 二次校验）
const TABS = [
  { key: "questions", label: "问题" },
  { key: "members", label: "成员" },
  { key: "tags", label: "标签" },
  { key: "settings", label: "设置" },
];

export function CourseManageView({ courseId }: { courseId: number }) {
  const role = useSessionStore((state) => state.me?.role);
  const [tab, setTab] = useState("questions");
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isStatusSaving, setIsStatusSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const detailState = useAsyncData(() => fetchCourseDetail(courseId), [courseId]);
  const detail: CourseDetail | null = detailState.data;
  const showToast: ShowToast = (tone, message) => setToast({ tone, message });

  async function handleUpdate(values: CourseFormValues): Promise<void> {
    setIsSaving(true);
    setSaveError(null);
    try {
      // 后端 PATCH 只接受 name/description/semester（编码不可改）
      await updateCourse(courseId, {
        name: values.name,
        description: values.description,
        semester: values.semester,
      });
      setIsEditOpen(false);
      showToast("success", "课程已更新");
      detailState.reload();
    } catch (caught) {
      setSaveError(toErrorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(status: "active" | "closed"): Promise<void> {
    if (isStatusSaving || detail?.status === status) return;
    setIsStatusSaving(true);
    try {
      await updateCourse(courseId, { status });
      showToast("success", status === "active" ? "课程已重新开放" : "课程已结课");
      detailState.reload();
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setIsStatusSaving(false);
    }
  }

  if (detailState.isLoading) return <LoadingSkeleton variant="detail" count={3} />;

  if (detailState.error !== null || !detail) {
    return (
      <ErrorState message={detailState.error ?? "课程不存在"} onRetry={detailState.reload} />
    );
  }

  const canManage = role === USER_ROLE.admin || detail.is_owner === true;
  if (!canManage) return <ForbiddenNotice />;

  return (
    <div className="flex flex-col gap-5">
      {toast ? <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} /> : null}

      <nav className="text-[12px] text-ink-subtle" aria-label="面包屑">
        <Link href="/teacher/courses" className="co-focusable hover:text-brand">
          我的课程
        </Link>
        <span className="mx-1.5" aria-hidden="true">
          /
        </span>
        <span>{detail.name}</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="min-w-0">
          <p className="co-kicker text-brand">课程管理</p>
          <h1 className="co-heading mt-1 text-[clamp(24px,3vw,32px)] [overflow-wrap:anywhere] text-ink">{detail.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-[12px] font-medium text-ink-subtle">
            <span className="rounded-full border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
              {detail.code}
            </span>
            <span>授课：{detail.teacher_name}</span>
            {detail.semester ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{detail.semester}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(detail.is_owner || role === USER_ROLE.admin) && <>
            <Link href={`/teacher/courses/${courseId}/experiences`} className="co-focusable rounded-md border border-line bg-white px-3 py-2 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft">回答经验审核</Link>
            <Link href={`/teacher/courses/${courseId}/trusted-tags`} className="co-focusable rounded-md border border-line bg-white px-3 py-2 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft">可信标签</Link>
            <Link href="/teacher/assistant" className="co-focusable rounded-md border border-line bg-white px-3 py-2 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft">班级助手</Link>
          </>}
          <Link
            href={`/teacher/courses/${courseId}/knowledge`}
            className="co-focusable inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-3 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft"
          >
            知识树与周报
          </Link>
          <Button variant="ghost" onClick={() => setIsEditOpen(true)}>
            编辑课程
          </Button>
          <Link
            href={`/courses/${courseId}`}
            target="_blank"
            rel="noreferrer"
            className="co-focusable inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-3 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft"
          >
            跨端查看
          </Link>
        </div>
      </div>

      <TabNav tabs={TABS} active={tab} onChange={setTab} />

      {tab === "questions" ? (
        <QuestionsTab courseId={courseId} showToast={showToast} />
      ) : null}
      {tab === "members" ? (
        <MembersTab courseId={courseId} showToast={showToast} />
      ) : null}
      {tab === "tags" ? (
        <TagsTab
          courseId={courseId}
          tags={detail.aggregates.tags}
          showToast={showToast}
          onCreated={detailState.reload}
        />
      ) : null}
      {tab === "settings" ? (
        <SettingsTab
          detail={detail}
          busy={isStatusSaving}
          onStatusChange={(status) => void handleStatusChange(status)}
        />
      ) : null}

      <CourseFormModal
        open={isEditOpen}
        title="编辑课程"
        initial={{
          name: detail.name,
          code: detail.code,
          description: detail.description,
          semester: detail.semester,
        }}
        lockCode
        submitting={isSaving}
        submitError={saveError}
        onSubmit={handleUpdate}
        onClose={() => setIsEditOpen(false)}
      />
    </div>
  );
}
