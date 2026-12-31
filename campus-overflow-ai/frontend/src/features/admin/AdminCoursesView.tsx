"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

import { fetchCourseDetail, listCourses, updateCourse } from "@/api/courses";
import { CourseFormModal, type CourseFormValues } from "@/features/teacher/CourseFormModal";
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Select,
  Toast,
  type SelectOption,
  type ToastTone,
} from "@/shared/components";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { COMMON_SEMESTER_OPTIONS } from "@/shared/constants/semester";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import type { Course, CourseDetail } from "@/shared/types/course";

const PAGE_SIZE = 10;

// 学期筛选为服务端参数（discovery GET /courses 支持 semester）；all=全部不传参
const SEMESTER_FILTER_OPTIONS: SelectOption[] = [
  { value: "all", label: "全部" },
  ...COMMON_SEMESTER_OPTIONS,
];

// 课程表（§4.3）：名称 · 课程编码 · 授课教师 · 学期 · 状态 · 问题数 · 操作
function AdminCoursesTable({
  courses,
  onEdit,
  loadingCourseId,
}: {
  courses: Course[];
  onEdit: (course: Course) => void;
  loadingCourseId: number | null;
}) {
  return (
    <SpotlightSurface ornateCorners className="co-surface co-ornate-frame min-w-0 overflow-x-auto">
      <table className="relative z-10 w-full tabular-nums min-w-[820px] border-collapse text-left">
        <thead>
          <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
            <th scope="col" className="py-3 pl-5 pr-4 font-semibold">名称</th>
            <th scope="col" className="py-3 pr-4 font-semibold">课程编码</th>
            <th scope="col" className="py-3 pr-4 font-semibold">授课教师</th>
            <th scope="col" className="py-3 pr-4 font-semibold">学期</th>
            <th scope="col" className="py-3 pr-4 font-semibold">状态</th>
            <th scope="col" className="py-3 pr-4 font-semibold">问题数</th>
            <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
          </tr>
        </thead>
        <tbody>
          {/* 表行高度按控件设计 §0.2 取 64px 下限 */}
          {courses.map((course, index) => (
            <tr
              key={course.id}
              style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
              className="co-stagger-in h-16 border-b border-line transition-colors duration-150 ease-standard last:border-b-0 hover:bg-brand-soft/65"
            >
              <td className="py-3 pl-5 pr-4">
                {/* 名称 → /courses/[id] 公开页（跨端查看） */}
                <Link
                  href={`/courses/${course.id}`}
                  className="co-focusable font-medium text-brand hover:underline"
                >
                  {course.name}
                </Link>
              </td>
              <td className="py-3 pr-4">
                <span className="rounded-md border border-line bg-panel px-2 py-0.5 font-mono text-[12px] text-ink-muted">
                  {course.code}
                </span>
              </td>
              <td className="py-3 pr-4 text-[13px] text-ink-muted">
                {course.teacher_name || "待定"}
              </td>
              <td className="py-3 pr-4 text-[13px] text-ink-subtle">
                {course.semester || "—"}
              </td>
              <td className="py-3 pr-4 text-[13px]">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${
                    course.status === "active"
                      ? "bg-success-soft text-success-ink"
                      : "bg-panel text-ink-subtle"
                  }`}
                >
                  {course.status === "active" ? (
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
                  ) : null}
                  {course.status === "active"
                    ? "进行中"
                    : course.status === "closed" ? "已结课" : course.status || "—"}
                </span>
              </td>
              <td className="py-3 pr-4 font-mono text-[13px] text-ink-muted">{course.question_count}</td>
              <td className="py-3 pr-4">
                <Button
                  variant="ghost"
                  disabled={loadingCourseId !== null}
                  onClick={() => onEdit(course)}
                >
                  {loadingCourseId === course.id ? "加载中…" : "编辑"}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </SpotlightSurface>
  );
}

// 课程管理（页面控件级设计说明 §4.3）：搜索/学期筛选 + 课程表 + 编辑 Modal（复用教师端表单）
// 登录与管理员守卫由 src/proxy.ts 服务端完成
export function AdminCoursesView() {
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [keyword, setKeyword] = useState("");
  // appliedKeyword：回车/按钮触发后才生效的搜索词，与输入框即时值分离
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [semester, setSemester] = useState("all");
  const [editTarget, setEditTarget] = useState<Course | null>(null);
  const [editDetail, setEditDetail] = useState<CourseDetail | null>(null);
  const [loadingCourseId, setLoadingCourseId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);

  const listState = useAsyncData(
    () =>
      listCourses({
        page,
        page_size: PAGE_SIZE,
        keyword: appliedKeyword === "" ? undefined : appliedKeyword,
        semester: semester === "all" ? undefined : semester,
      }),
    [page, appliedKeyword, semester, reloadToken],
  );
  const courses: Course[] = listState.data?.items ?? [];
  const isReady = !listState.isLoading && listState.error === null;

  // 搜索触发（回车或按钮）：条件变更后回到第 1 页（服务端筛选）
  function handleSearch() {
    setAppliedKeyword(keyword.trim());
    setPage(1);
  }

  async function handleOpenEdit(course: Course): Promise<void> {
    if (loadingCourseId !== null) return;
    setLoadingCourseId(course.id);
    setSubmitError(null);
    try {
      const detail = await fetchCourseDetail(course.id);
      setEditDetail(detail);
      setEditTarget(course);
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    } finally {
      setLoadingCourseId(null);
    }
  }

  async function handleEditSubmit(values: CourseFormValues): Promise<void> {
    if (editTarget === null || editDetail === null) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await updateCourse(editTarget.id, {
        name: values.name,
        description: values.description,
        semester: values.semester,
      });
      setEditTarget(null);
      setEditDetail(null);
      setToast({ tone: "success", message: "课程已更新" });
      setReloadToken((token) => token + 1);
    } catch (caught) {
      // 失败保留 Modal 与已填内容，错误经 Modal 行内提示
      setSubmitError(toErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {toast ? (
        <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
      ) : null}

      <PageHeader
        kicker="课程治理"
        headingLevel="h2"
        title="课程管理"
        description="查看全站课程、授课教师与状态，可进入编辑弹窗维护课程资料。"
      />

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-wrap items-end gap-3 p-4">
        <div className="relative z-10 w-full sm:w-[240px]">
          <Input
            label="搜索课程"
            value={keyword}
            placeholder="课程名或课程编码"
            className="w-full"
            onChange={(event) => setKeyword(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleSearch();
            }}
          />
        </div>
        <Button className="co-btn-sheen relative z-10" onClick={handleSearch}>搜索</Button>
        <div className="relative z-10 w-full sm:w-[150px]">
          <Select
            label="学期"
            value={semester}
            options={SEMESTER_FILTER_OPTIONS}
            onChange={(event) => {
              setSemester(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </SpotlightSurface>

      {listState.isLoading ? <LoadingSkeleton variant="list" count={5} /> : null}

      {listState.error !== null ? (
        <ErrorState message={listState.error} onRetry={listState.reload} />
      ) : null}

      {isReady && courses.length === 0 ? (
        <EmptyState
          title="暂无课程"
          description="平台上还没有课程，或当前筛选条件没有匹配结果。"
        />
      ) : null}

      {isReady && courses.length > 0 ? (
        <AdminCoursesTable
          courses={courses}
          onEdit={(course) => {
            void handleOpenEdit(course);
          }}
          loadingCourseId={loadingCourseId}
        />
      ) : null}

      {listState.data !== null && listState.data.total > PAGE_SIZE ? (
        <div className="flex justify-center">
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={listState.data.total}
            onChange={(next) => setPage(next)}
          />
        </div>
      ) : null}

      <CourseFormModal
        open={editTarget !== null}
        title="编辑课程"
        lockCode
        submitting={isSubmitting}
        submitError={submitError}
        initial={
          editDetail === null
            ? null
            : {
                name: editDetail.name,
                code: editDetail.code,
                description: editDetail.description,
                semester: editDetail.semester,
              }
        }
        onSubmit={(values) => void handleEditSubmit(values)}
        onClose={() => {
          setEditTarget(null);
          setEditDetail(null);
        }}
      />
    </div>
  );
}
