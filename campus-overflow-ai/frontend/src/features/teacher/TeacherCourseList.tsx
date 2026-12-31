"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { fetchAllCourses, fetchMyCourses } from "@/api/courses";
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from "@/shared/components";
import { USER_ROLE } from "@/shared/constants/domain";
import { useSessionStore } from "@/shared/stores/session-store";
import type { CourseListItem } from "@/shared/types/course";
import { isGraduateAssistant } from "@/shared/utils/assistant";

import { CourseForm } from "./CourseForm";

type LoadStatus = "loading" | "ready" | "error";

/** 我的课程（P-T02）：列表 + 新建课程；点课程卡进入课程管理详情 */
export function TeacherCourseList() {
  const router = useRouter();
  const me = useSessionStore((state) => state.me);
  const assistantCourseIds = useSessionStore((state) => state.assistantCourseIds);
  const role = me?.role;
  const username = me?.username;
  const isAssistant = !!me && isGraduateAssistant(me, assistantCourseIds);
  const [courses, setCourses] = useState<CourseListItem[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!username) return;
    let cancelled = false;
    void (async () => {
      // 先让出一次微任务：避免在 effect 中同步 setState（react-hooks/set-state-in-effect）
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        // 认证助教只读课程列表：服务端按 approved 助教关系筛选并分页取全（R-005 按课程授予）。
        const items = isAssistant
          ? await fetchAllCourses({ assistant_scope: "approved" })
          : await (role === USER_ROLE.admin ? fetchMyCourses(true) : fetchMyCourses());
        if (cancelled) return;
        setCourses(items);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username, role, isAssistant, assistantCourseIds, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);
  const canCreate = !isAssistant && (role === USER_ROLE.teacher || role === USER_ROLE.admin);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        kicker={isAssistant ? "助教工作区" : "教学管理"}
        title={isAssistant ? "课程列表" : role === USER_ROLE.admin ? "全部课程" : "我的课程"}
        description={isAssistant ? "仅显示已获批协助的课程，可进入课程查看问答。" : "管理课程信息、成员、标签、知识树与教材。"}
        actions={
          canCreate && !creating ? (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="co-focusable cursor-pointer rounded-md border border-transparent bg-brand px-4 py-2 text-[14px] font-semibold text-white transition-[border-color,background-color,box-shadow] duration-150 ease-standard hover:bg-brand-strong"
            >
              ＋ 新建课程
            </button>
          ) : null
        }
      />

      {creating ? (
        <CourseForm
          onSaved={() => {
            setCreating(false);
            reload();
          }}
          onCancel={() => setCreating(false)}
        />
      ) : null}

      {status === "loading" ? <LoadingSkeleton variant="list" count={3} /> : null}

      {status === "error" ? (
        <ErrorState message="课程列表加载失败，请检查网络后重试。" onRetry={reload} />
      ) : null}

      {status === "ready" && courses.length === 0 ? (
        <EmptyState
          title={isAssistant ? "暂无课程" : role === USER_ROLE.admin ? "暂无课程" : canCreate ? "还没有你负责的课程" : "「我的课程」只显示你任教的课程"}
          description={
            isAssistant
              ? "当前没有可查看的课程。"
              : canCreate
                ? "新建一门课程后，就可以在这里管理它。"
                : "当前账号没有任教的课程（管理员/助教可在学生端课程列表查看全部课程）。"
          }
          actionLabel={canCreate ? "新建课程" : "查看全部课程"}
          onAction={canCreate ? () => setCreating(true) : () => router.push("/courses")}
        />
      ) : null}

      {status === "ready" && courses.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {courses.map((course) => {
            const detailHref = isAssistant ? `/courses/${course.id}` : `/teacher/courses/${course.id}`;
            return (
              <li key={course.id} className="co-surface p-4 sm:p-5">
                <Link
                  href={detailHref}
                  className="co-focusable co-heading [overflow-wrap:anywhere] text-[18px] text-ink hover:text-brand"
                >
                  {course.name}
                </Link>
                <p className="mt-2 flex flex-wrap items-center gap-2 tabular-nums text-[12px] font-medium text-ink-subtle">
                  <span className="rounded-full border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    {course.code}
                  </span>
                  <span>{course.member_count} 成员</span>
                  <span aria-hidden="true">·</span>
                  <span>{course.question_count} 问题</span>
                </p>
                <Link
                  href={detailHref}
                  className="co-focusable mt-3 inline-flex min-h-[40px] items-center rounded-md border border-line bg-white px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft"
                >
                  {isAssistant ? "查看课程" : "课程管理"}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
