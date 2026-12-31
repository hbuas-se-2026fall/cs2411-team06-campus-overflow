"use client";

import { useState, type CSSProperties } from "react";

import {
  archiveSkill,
  createSkill,
  fetchSkill,
  listSkills,
  publishSkill,
  setSkillStatus,
  updateSkill,
  type SkillDetail,
  type SkillItem,
  type SkillUpsertInput,
} from "@/api/workflow-skills";
import {
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  LoadingSkeleton,
  Pagination,
  StatusBadge,
  Select,
  Textarea,
} from "@/shared/components";
import { AiStarburstMark, ObservatoryOrbArt } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { AGENT_TASK_TYPE_LABELS } from "./agentLabels";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<SkillItem["status"], string> = {
  draft: "草稿",
  active: "已启用",
  disabled: "已停用",
  archived: "已归档",
};

const VERSION_STATUS_LABELS: Record<string, string> = {
  draft: "草稿",
  published: "已发布",
};

const TASK_TYPES = [
  "moderation_scan",
  "moderation_patrol",
  "similar_questions",
  "suggest_tags",
  "knowledge_tree",
  "doc_draft",
  "teaching_report",
  "chat",
];

type EditorFields = {
  name: string;
  taskType: string;
  courseId: string;
  conditions: string;
  steps: string;
  tips: string;
  checks: string;
  maxTokens: string;
};

const EMPTY_FIELDS: EditorFields = {
  name: "",
  taskType: "moderation_scan",
  courseId: "",
  conditions: "",
  steps: "",
  tips: "",
  checks: "",
  maxTokens: "1500",
};

function linesOf(text: string): string[] {
  return text.split("\n").map((line) => line.trim()).filter(Boolean);
}

function fieldsFromDetail(detail: SkillDetail): EditorFields {
  const content = detail.versions.find((item) => item.status === "draft")?.content
    ?? detail.versions.find((item) => item.version === detail.current_version)?.content
    ?? detail.versions[0]?.content;
  return {
    name: detail.name,
    taskType: detail.task_type,
    courseId: detail.course_id === null ? "" : String(detail.course_id),
    conditions: content?.conditions.join("\n") ?? "",
    steps: content?.steps.join("\n") ?? "",
    tips: content?.tips.join("\n") ?? "",
    checks: content?.checks.join("\n") ?? "",
    maxTokens: String(content?.max_tokens ?? 1500),
  };
}

export function WorkflowSkillsView() {
  const [status, setStatus] = useState<"" | SkillItem["status"]>("");
  const [taskType, setTaskType] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [page, setPage] = useState(1);
  const normalizedCourseId = Number(courseFilter);
  const state = useAsyncData(
    () => listSkills({
      page,
      page_size: PAGE_SIZE,
      status: status || undefined,
      task_type: taskType || undefined,
      course_id: Number.isInteger(normalizedCourseId) && normalizedCourseId > 0
        ? normalizedCourseId
        : undefined,
    }),
    [status, taskType, courseFilter, page],
  );
  const items = state.data?.items ?? [];
  const total = state.data?.total ?? 0;

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<SkillDetail | null>(null);
  const [fields, setFields] = useState<EditorFields>(EMPTY_FIELDS);
  const [editorLoading, setEditorLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<SkillItem | null>(null);

  function updateField<K extends keyof EditorFields>(key: K, value: EditorFields[K]) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  function openCreate() {
    setEditing(null);
    setFields(EMPTY_FIELDS);
    setError(null);
    setEditorOpen(true);
  }

  async function openEdit(item: SkillItem) {
    setEditing(null);
    setError(null);
    setEditorOpen(true);
    setEditorLoading(true);
    try {
      const detail = await fetchSkill(item.id);
      setEditing(detail);
      setFields(fieldsFromDetail(detail));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "技能详情加载失败");
      setEditorOpen(false);
    } finally {
      setEditorLoading(false);
    }
  }

  function buildInput(): SkillUpsertInput | null {
    const name = fields.name.trim();
    const task = fields.taskType.trim();
    if (!name || !task) {
      setError("名称和任务类型不能为空");
      return null;
    }
    const maxTokens = Number(fields.maxTokens);
    if (!Number.isInteger(maxTokens) || maxTokens < 0 || maxTokens > 4000) {
      setError("最大词元数 必须是 0~4000 的整数");
      return null;
    }
    const courseId = fields.courseId.trim() === "" ? null : Number(fields.courseId);
    if (courseId !== null && (!Number.isInteger(courseId) || courseId < 1)) {
      setError("课程编号必须是正整数，或留空表示全局");
      return null;
    }
    const conditions = linesOf(fields.conditions);
    const steps = linesOf(fields.steps);
    const tips = linesOf(fields.tips);
    const checks = linesOf(fields.checks);
    if ([conditions, steps, tips, checks].some((items) => items.length > 20)) {
      setError("条件、步骤、提示和检查项每类最多 20 条");
      return null;
    }
    return {
      name,
      task_type: task,
      course_id: courseId,
      content: {
        conditions,
        steps,
        tips,
        checks,
        max_tokens: maxTokens,
      },
    };
  }

  async function saveDraft() {
    const input = buildInput();
    if (!input) return;
    setBusy(true);
    setError(null);
    try {
      if (editing) await updateSkill(editing.id, input);
      else await createSkill(input);
      setEditorOpen(false);
      state.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存技能失败");
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: () => Promise<unknown>, afterSuccess?: () => void) {
    setBusy(true);
    setError(null);
    try {
      await action();
      afterSuccess?.();
      state.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }

  async function publishFromEditor(version?: number) {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      if (version === undefined) await publishSkill(editing.id);
      else await publishSkill(editing.id, version);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "发布失败");
      setBusy(false);
      return;
    }

    try {
      const next = await fetchSkill(editing.id);
      setEditing(next);
      setFields(fieldsFromDetail(next));
    } catch {
      setError(
        version === undefined
          ? "已发布，但详情刷新失败，请重新打开编辑。"
          : "已回滚，但详情刷新失败，请重新打开编辑。",
      );
    } finally {
      state.reload();
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SpotlightSurface
        tone="gilded"
        filigree
        className="co-ai-surface co-filigree-card group flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
      >
        <div className="relative z-10 min-w-0 flex-1">
          <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
            <AiStarburstMark className="size-3.5 text-brand" />
            <span>治理路径</span>
          </p>
          <h2 className="co-display mt-1 text-[clamp(24px,2.8vw,32px)] text-ink">工作流技能</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            管理可复用治理路径。草稿不会注入，发布并经开关启用后才会参与匹配。
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-3">
          <ObservatoryOrbArt active={items.some((item) => item.status === "active")} className="hidden size-14 sm:block" />
          <Button className="co-btn-sheen" onClick={openCreate}>新建技能</Button>
        </div>
      </SpotlightSurface>

      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-wrap items-end gap-3 p-4">
        <div className="relative z-10 w-full sm:w-[170px]">
          <Select
            label="状态"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as "" | SkillItem["status"]);
              setPage(1);
            }}
            options={[
              { value: "", label: "全部状态" },
              ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <div className="relative z-10 w-full sm:w-[210px]">
          <Select
            label="任务类型"
            value={taskType}
            onChange={(event) => {
              setTaskType(event.target.value);
              setPage(1);
            }}
            options={[
              { value: "", label: "全部任务" },
              ...TASK_TYPES.map((value) => ({ value, label: AGENT_TASK_TYPE_LABELS[value] ?? value })),
            ]}
          />
        </div>
        <div className="relative z-10 w-full sm:w-[170px]">
          <Input
            label="课程编号筛选"
            type="number"
            min={1}
            value={courseFilter}
            onChange={(event) => {
              setCourseFilter(event.target.value);
              setPage(1);
            }}
          />
        </div>
      </SpotlightSurface>

      {error && !editorOpen ? (
        <p role="alert" className="rounded-md border border-danger-line bg-danger-soft px-4 py-2 text-[13px] text-danger-ink">
          {error}
        </p>
      ) : null}
      {state.isLoading ? <LoadingSkeleton variant="detail" count={3} /> : null}
      {state.error !== null ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : null}
      {!state.isLoading && state.error === null ? (
        items.length === 0 ? (
          <EmptyState
            title="暂无技能"
            description="创建草稿后，经过发布与启用才会进入受控注入候选。"
            actionLabel="新建技能"
            onAction={openCreate}
          />
        ) : (
          <>
            <SpotlightSurface ornateCorners className="co-surface co-ornate-frame min-w-0 overflow-x-auto">
              <table className="relative z-10 w-full tabular-nums min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
                    <th scope="col" className="py-3 pl-5 pr-4 font-semibold">名称</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">任务类型</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">课程</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">状态</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">当前版本</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr
                      key={item.id}
                      style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                      className="co-stagger-in border-b border-line text-[13px] transition-colors duration-150 ease-standard hover:bg-brand-soft/65"
                    >
                      <td className="py-3 pl-5 pr-4 font-medium text-ink">{item.name}</td>
                      <td className="py-3 pr-4">{AGENT_TASK_TYPE_LABELS[item.task_type] ?? item.task_type}</td>
                      <td className="py-3 pr-4">{item.course_id === null ? "全局" : `#${item.course_id}`}</td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <span className="inline-flex items-center gap-1.5">
                          {item.status === "active" ? (
                            <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-success text-success" />
                          ) : null}
                          <StatusBadge
                            tone={item.status === "active" ? "done" : item.status === "draft" ? "open" : "closed"}
                            label={STATUS_LABELS[item.status] ?? item.status}
                          />
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono">{item.current_version ? `v${item.current_version}` : "—"}</td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            className="co-focusable inline-flex min-h-9 cursor-pointer items-center text-brand hover:underline"
                            onClick={() => { void openEdit(item); }}
                          >
                            编辑
                          </button>
                          {item.status === "draft" ? (
                            <button
                              type="button"
                              className="co-focusable inline-flex min-h-9 cursor-pointer items-center text-brand hover:underline"
                              disabled={busy}
                              onClick={() => { void runAction(() => publishSkill(item.id)); }}
                            >
                              发布
                            </button>
                          ) : null}
                          {item.status !== "archived" && item.current_version !== null ? (
                            <button
                              type="button"
                              className="co-focusable inline-flex min-h-9 cursor-pointer items-center text-brand hover:underline"
                              disabled={busy}
                              onClick={() => {
                                void runAction(() => setSkillStatus(
                                  item.id,
                                  item.status === "active" ? "disabled" : "active",
                                ));
                              }}
                            >
                              {item.status === "active" ? "停用" : "启用"}
                            </button>
                          ) : null}
                          {item.status !== "archived" ? (
                            <button
                              type="button"
                              className="co-focusable inline-flex min-h-9 cursor-pointer items-center text-danger-ink hover:underline"
                              disabled={busy}
                              onClick={() => setArchiveTarget(item)}
                            >
                              归档
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SpotlightSurface>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-ink-subtle">共 {total} 条</p>
              {total > PAGE_SIZE ? (
                <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
              ) : null}
            </div>
          </>
        )
      ) : null}

      <Drawer
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        dismissible={!busy && !editorLoading}
        title={editing ? `编辑技能 #${editing.id}` : "新建技能"}
        className="w-[620px] max-w-[95vw]"
        footer={(
          <>
            <Button variant="ghost" onClick={() => setEditorOpen(false)} disabled={busy}>
              取消
            </Button>
            <Button onClick={() => { void saveDraft(); }} disabled={busy || editorLoading} isLoading={busy}>
              保存草稿
            </Button>
          </>
        )}
      >
        {editorLoading ? <LoadingSkeleton variant="detail" count={3} /> : (
          <div className="flex flex-col gap-3">
            <Input
              label="名称"
              value={fields.name}
              maxLength={200}
              onChange={(event) => updateField("name", event.target.value)}
            />
            <Select
              label="任务类型"
              value={fields.taskType}
              onChange={(event) => updateField("taskType", event.target.value)}
              options={TASK_TYPES.map((value) => ({ value, label: AGENT_TASK_TYPE_LABELS[value] ?? value }))}
            />
            <Input
              label="课程编号（留空表示全局）"
              type="number"
              min={1}
              value={fields.courseId}
              onChange={(event) => updateField("courseId", event.target.value)}
            />
            <Textarea
              label="适用条件"
              rows={3}
              value={fields.conditions}
              onChange={(event) => updateField("conditions", event.target.value)}
              hint="每行一条，最多 20 条。"
            />
            <Textarea
              label="执行步骤"
              rows={4}
              value={fields.steps}
              onChange={(event) => updateField("steps", event.target.value)}
              hint="每行一步，只描述可复用路径，不授予工具或角色权限。"
            />
            <Textarea
              label="提示"
              rows={3}
              value={fields.tips}
              onChange={(event) => updateField("tips", event.target.value)}
            />
            <Textarea
              label="检查项"
              rows={3}
              value={fields.checks}
              onChange={(event) => updateField("checks", event.target.value)}
            />
            <Input
              label="最大注入词元数"
              type="number"
              min={0}
              max={4000}
              value={fields.maxTokens}
              onChange={(event) => updateField("maxTokens", event.target.value)}
            />
            {error ? <p role="alert" className="text-[13px] text-danger-ink">{error}</p> : null}

            {editing && editing.versions.length > 0 ? (
              <section className="mt-3 border-t border-line pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="co-heading text-[15px] text-ink">版本历史</h3>
                  {editing.versions.some((version) => version.status === "draft") ? (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => { void publishFromEditor(); }}
                    >
                      发布草稿
                    </Button>
                  ) : null}
                </div>
                <ul className="relative mt-2.5 flex flex-col gap-2 pl-5">
                  <span
                    aria-hidden="true"
                    className="co-timeline-track pointer-events-none absolute bottom-3 left-[6px] top-3 w-0.5 rounded-full bg-line"
                  />
                  {editing.versions.map((version, index) => (
                    <li
                      key={version.version}
                      style={{ "--co-stagger": index } as CSSProperties}
                      className="co-stagger-in co-card-kinetic relative rounded-lg border border-line bg-panel px-3 py-2 text-[12px]"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute -left-[18px] top-3 size-2 rounded-full bg-brand ring-4 ring-brand-soft"
                      />
                      <span className="font-medium">
                        v{version.version} · {VERSION_STATUS_LABELS[version.status] ?? version.status}
                      </span>
                      <span className="ml-2 text-ink-subtle">
                        {version.published_at
                          ? new Date(version.published_at).toLocaleString("zh-CN")
                          : version.status === "published"
                            ? "发布时间未知"
                            : "未发布"}
                      </span>
                      {version.status !== "draft" && version.version === editing.current_version ? (
                        <span className="ml-3 rounded-full bg-success-soft px-2 py-0.5 font-medium text-success-ink">当前版本</span>
                      ) : version.status !== "draft" ? (
                        <button
                          type="button"
                          className="co-focusable ml-3 cursor-pointer text-brand hover:underline"
                          disabled={busy}
                          onClick={() => { void publishFromEditor(version.version); }}
                        >
                          回滚到此版本
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={archiveTarget !== null}
        busy={busy}
        title="确认归档技能"
        description="归档后不再参与注入，但历史版本与运行引用会保留，不能物理删除。"
        confirmLabel="确认归档"
        danger
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (!archiveTarget) return;
          void runAction(async () => {
            await archiveSkill(archiveTarget.id);
            setArchiveTarget(null);
          }, () => {
            if (!status) return;
            const lastPage = Math.max(1, Math.ceil((total - 1) / PAGE_SIZE));
            if (page > lastPage) setPage(lastPage);
          });
        }}
      />
    </div>
  );
}
