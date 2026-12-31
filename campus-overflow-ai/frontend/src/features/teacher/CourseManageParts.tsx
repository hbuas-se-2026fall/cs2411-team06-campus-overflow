"use client";

// 课程管理详情四 Tab 的内容组件（页面控件级设计说明 §3.3）：
// 问题/成员为独立分页请求（page_size=10）；标签直接消费头卡详情的 aggregates.tags，不另发请求
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  listCourseMembers,
  listCourseQuestions,
  removeCourseMember,
} from "@/api/courses";
import { createCourseOfficialTag } from "@/api/tags";
import { createTeacherModerationCase } from "@/api/governance";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Pagination,
  TagChip,
  UserLine,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage } from "@/shared/hooks/useAsyncData";
import type { CourseDetail, CourseMember } from "@/shared/types/course";
import type { QuestionListItem } from "@/shared/types/question";
import type { TagListItem } from "@/shared/types/tag";

// 全局操作反馈回调：由 CourseManageView 注入，统一在页顶渲染 Toast
export type ShowToast = (tone: ToastTone, message: string) => void;

const PAGE_SIZE = 10;

type ListStatus = "loading" | "ready" | "error";

// 问题 Tab：课程内问题分页列表，行内展示问题卡要点 + 隐藏内容处置入口
export function QuestionsTab({
  courseId,
  showToast,
}: {
  courseId: number;
  showToast: ShowToast;
}) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<QuestionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<ListStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // 先让出一次微任务：避免在 effect 中同步 setState（react-hooks/set-state-in-effect）
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const result = await listCourseQuestions(courseId, { page, page_size: PAGE_SIZE });
        if (cancelled) return;
        setItems(result.items);
        setTotal(result.total);
        setStatus("ready");
      } catch (caught) {
        if (cancelled) return;
        setError(toErrorMessage(caught));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, page, reloadToken]);

  return (
    <div className="flex flex-col gap-3">
      {status === "loading" ? <LoadingSkeleton variant="list" count={4} /> : null}

      {status === "error" ? (
        <ErrorState
          message={error ?? "课程问题加载失败，请稍后重试"}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <EmptyState title="该课程暂无问题" description="同学还没有在该课程下提问。" />
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <>
          <ul className="flex flex-col gap-3">
            {items.map((question, index) => (
              <QuestionManageRow
                key={question.id}
                question={question}
                index={index}
                showToast={showToast}
              />
            ))}
          </ul>
          {total > PAGE_SIZE ? (
            <div className="flex justify-center">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={total}
                onChange={(next) => setPage(next)}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function QuestionManageRow({
  question,
  index,
  showToast,
}: {
  question: QuestionListItem;
  index: number;
  showToast: ShowToast;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleHide(): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await createTeacherModerationCase({
        target_type: "question",
        target_id: question.id,
        reason: "教师课程范围内容处置",
      });
      router.push(`/teacher/moderation?case_id=${data.id}`);
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties} className="co-stagger-in">
      <SpotlightSurface
        ornateCorners
        className="co-surface co-ornate-frame co-card-kinetic flex min-h-[64px] flex-wrap items-center justify-between gap-4 px-5 py-3.5"
      >
        <div className="relative z-10 min-w-0">
          <Link
            href={`/questions/${question.id}`}
            className="co-focusable break-words text-[15px] font-medium text-ink underline-offset-2 transition-colors duration-150 ease-standard hover:text-brand hover:underline"
          >
            {question.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[12px] text-ink-subtle">
            <span>提问者 · {question.author}</span>
            <span>{question.answer_count} 回答</span>
          </p>
        </div>
        <Button
          variant="ghost"
          className="relative z-10 shrink-0 whitespace-nowrap"
          disabled={busy}
          isLoading={busy}
          onClick={() => void handleHide()}
        >
          隐藏内容
        </Button>
      </SpotlightSurface>
    </li>
  );
}

// 成员 Tab：成员分页表格（用户/角色/加入时间/移出）
export function MembersTab({
  courseId,
  showToast,
}: {
  courseId: number;
  showToast: ShowToast;
}) {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CourseMember[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<ListStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [removeTarget, setRemoveTarget] = useState<CourseMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const result = await listCourseMembers(courseId, { page, page_size: PAGE_SIZE });
        if (cancelled) return;
        setItems(result.items);
        setTotal(result.total);
        setStatus("ready");
      } catch (caught) {
        if (cancelled) return;
        setError(toErrorMessage(caught));
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [courseId, page, reloadToken]);

  async function handleRemove(): Promise<void> {
    if (removeTarget === null || isRemoving) return;
    const target = removeTarget;
    setIsRemoving(true);
    try {
      await removeCourseMember(courseId, target.user_id);
      setRemoveTarget(null);
      showToast("success", `已将 ${target.username} 移出课程`);
      if (items.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setReloadToken((token) => token + 1);
      }
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setIsRemoving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {status === "loading" ? <LoadingSkeleton variant="list" count={4} /> : null}

      {status === "error" ? (
        <ErrorState
          message={error ?? "成员列表加载失败，请稍后重试"}
          onRetry={() => setReloadToken((token) => token + 1)}
        />
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <EmptyState title="该课程暂无成员" description="还没有学生加入该课程。" />
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <>
          <SpotlightSurface ornateCorners className="co-surface co-ornate-frame min-w-0 overflow-x-auto">
            <table className="relative z-10 w-full tabular-nums min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
                  <th scope="col" className="py-3 pl-5 pr-4 font-semibold">用户</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">角色</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">加入时间</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
                </tr>
              </thead>
              <tbody>
                {/* 表行高度按控件设计 §0.2 取 64px 下限 */}
                {items.map((member, index) => (
                  <tr
                    key={member.user_id}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    className="co-stagger-in h-16 border-b border-line transition-colors duration-150 ease-standard last:border-b-0 hover:bg-brand-soft/65"
                  >
                    <td className="py-3 pl-5 pr-4">
                      {/* 成员接口未回角色字段，按学生徽标展示（同课程活跃用户做法） */}
                      <UserLine
                        userId={member.user_id}
                        nickname={member.username}
                        role="student"
                        size="sm"
                      />
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-ink-muted">学生</td>
                    <td className="py-3 pr-4 font-mono text-[13px] text-ink-muted">
                      {formatJoinedDate(member.joined_at)}
                    </td>
                    <td className="py-3 pr-4">
                      <Button
                        variant="ghost"
                        onClick={() => setRemoveTarget(member)}
                      >
                        移出
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SpotlightSurface>
          {total > PAGE_SIZE ? (
            <div className="flex justify-center">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={total}
                onChange={(next) => setPage(next)}
              />
            </div>
          ) : null}
        </>
      ) : null}

      <ConfirmDialog
        open={removeTarget !== null}
        busy={isRemoving}
        danger
        title={`移出成员 · ${removeTarget?.username ?? ""}`}
        description="移出后该学生将失去课程成员权限；对方可再次自行加入课程。"
        onConfirm={() => void handleRemove()}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}

// ISO 串直接截取日期部分展示，避免时区换算导致日期偏移
function formatJoinedDate(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : iso;
}

// 标签 Tab：本课程标签（来自详情聚合）+ 负责教师创建官方标签
export function TagsTab({
  courseId,
  tags,
  showToast,
  onCreated,
}: {
  courseId: number;
  tags: TagListItem[];
  showToast: ShowToast;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleCreate(): Promise<void> {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await createCourseOfficialTag(courseId, name.trim());
      setName("");
      showToast("success", "官方标签已创建");
      onCreated();
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {tags.length === 0 ? (
        <EmptyState title="该课程暂无标签" description="发布问题时选择的标签会展示在这里。" />
      ) : (
        <SpotlightSurface ornateCorners className="co-surface co-ornate-frame p-4 sm:p-5">
          <ul className="relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2.5">
            {tags.map((tag, index) => (
              <li
                key={tag.id}
                style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                className="co-stagger-in flex items-center gap-1.5"
              >
                <TagChip label={tag.name} />
                <span className="text-[12px] text-ink-subtle">{tag.question_count} 个问题</span>
              </li>
            ))}
          </ul>
        </SpotlightSurface>
      )}

      <OrnateRuleDivider className="-my-1" />

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-col gap-2.5 p-4 sm:p-5">
        <h3 className="co-heading relative z-10 text-[15px] text-ink">新建标签</h3>
        <div className="relative z-10 flex items-end gap-2">
          <Input
            label="标签名称"
            value={name}
            maxLength={50}
            placeholder="如：动态规划"
            disabled={busy}
            className="min-w-0 flex-1"
            onChange={(event) => setName(event.target.value)}
          />
          <Button
            variant="ghost"
            disabled={!name.trim() || busy}
            isLoading={busy}
            className="shrink-0 whitespace-nowrap"
            onClick={() => void handleCreate()}
          >
            确认
          </Button>
        </div>
        <p className="relative z-10 text-[12px] text-ink-subtle">
          官方标签由课程负责教师维护，同名标签重复创建不会产生重复记录。
        </p>
      </SpotlightSurface>
    </div>
  );
}

// 设置 Tab：课程状态 + 课程说明文案
export function SettingsTab({
  detail,
  busy,
  onStatusChange,
}: {
  detail: CourseDetail;
  busy: boolean;
  onStatusChange: (status: "active" | "closed") => void;
}) {
  const status = detail.status ?? "active";
  return (
    <SpotlightSurface as="section" aria-label="课程设置" ornateCorners className="co-surface co-ornate-frame flex flex-col gap-5 p-4 sm:p-5">
      <fieldset className="relative z-10 flex flex-col gap-2.5 border-none p-0">
        <legend className="text-[13px] font-medium text-ink-muted">课程状态</legend>
        <div className="flex items-center gap-4">
          <label className="co-card-kinetic flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas/90 px-3.5 py-2 text-[14px] text-ink has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-strong">
            <input
              type="radio"
              name="course-status"
              value="active"
              checked={status === "active"}
              disabled={busy}
              onChange={() => onStatusChange("active")}
              className="accent-brand"
            />
            进行中
          </label>
          <label className="co-card-kinetic flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-canvas/90 px-3.5 py-2 text-[14px] text-ink has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-strong">
            <input
              type="radio"
              name="course-status"
              value="closed"
              checked={status === "closed"}
              disabled={busy}
              onChange={() => onStatusChange("closed")}
              className="accent-brand"
            />
            已结课
          </label>
        </div>
        <p className="text-[12px] text-ink-subtle">
          结课后保留历史内容，但不再作为进行中课程展示。
        </p>
      </fieldset>
      <OrnateRuleDivider className="relative z-10 -my-2" />
      <div className="relative z-10 flex flex-col gap-1">
        <span className="text-[13px] font-medium text-ink-muted">课程说明</span>
        {detail.description ? (
          <p className="text-[14px] leading-relaxed text-ink">{detail.description}</p>
        ) : (
          <p className="text-[13px] text-ink-subtle">暂无课程简介</p>
        )}
      </div>
    </SpotlightSurface>
  );
}
