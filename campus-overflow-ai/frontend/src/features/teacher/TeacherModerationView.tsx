"use client";

import { RISK_LABELS, SOURCE_LABELS, TARGET_LABELS } from "@/features/agent-assist/moderationLabels";
import { useState, type CSSProperties } from "react";

import { listCourses } from "@/api/courses";
import {
  fetchTeacherModerationCase,
  fetchTeacherModerationCases,
  resolveTeacherModerationCase,
} from "@/api/governance";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Select,
  TabNav,
  Textarea,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ShieldCheckIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import type { TeacherModerationCaseItem } from "@/shared/types/governance";

const PAGE_SIZE = 12;
const QUEUE_TABS = [
  { key: "pending", label: "待处理" },
  { key: "resolved", label: "已处理" },
];
const DECISION_OPTIONS = [
  { value: "hide", label: "隐藏内容" },
  { value: "edit", label: "要求修改" },
  { value: "warn", label: "警告作者" },
  { value: "skip", label: "跳过工单" },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "待处理",
  agent_proposed: "助手建议",
  manager_directed: "待执行",
  executed: "已处置",
  rejected: "已跳过",
};
const EMPTY_CASES: TeacherModerationCaseItem[] = [];

function parseInitialCaseId(value?: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed > 0 ? parsed : null;
}

export function TeacherModerationView({ initialCaseId }: { initialCaseId?: string | null }) {
  const [activeTab, setActiveTab] = useState("pending");
  const [courseId, setCourseId] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(
    parseInitialCaseId(initialCaseId),
  );
  const [reloadToken, setReloadToken] = useState(0);
  const [decision, setDecision] = useState("hide");
  const [feedback, setFeedback] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);

  const coursesState = useAsyncData(
    () => listCourses({ mine: true, page: 1, page_size: 100 }),
    [],
  );
  const listState = useAsyncData(
    () => fetchTeacherModerationCases({
      page,
      page_size: PAGE_SIZE,
      status: activeTab,
      course_id: courseId ? Number(courseId) : undefined,
    }),
    [activeTab, courseId, page, reloadToken],
  );
  const cases = listState.data?.items ?? EMPTY_CASES;
  const effectiveSelectedId =
    selectedId !== null && cases.some((item) => item.id === selectedId)
      ? selectedId
      : cases[0]?.id ?? null;
  const detailState = useAsyncData(
    () => effectiveSelectedId === null
      ? Promise.resolve(null)
      : fetchTeacherModerationCase(effectiveSelectedId),
    [effectiveSelectedId, reloadToken],
  );
  const total = listState.data?.total ?? 0;
  const detail = detailState.data;
  const courseOptions = [
    { value: "", label: "全部课程" },
    ...(coursesState.data?.items ?? []).map((course) => ({
      value: String(course.id),
      label: course.name,
    })),
  ];

  function changeTab(key: string) {
    setActiveTab(key);
    setPage(1);
    setSelectedId(null);
  }

  function selectCase(item: TeacherModerationCaseItem) {
    setSelectedId(item.id);
    setDecision("hide");
    setFeedback("");
  }

  async function handleResolve(): Promise<void> {
    if (effectiveSelectedId === null || feedback.trim() === "" || resolving) return;
    setResolving(true);
    try {
      await resolveTeacherModerationCase(effectiveSelectedId, {
        decision: decision as "hide" | "edit" | "warn" | "skip",
        manager_feedback: feedback.trim(),
      });
      setConfirming(false);
      setFeedback("");
      setToast({ tone: "success", message: "工单处置完成" });
      setReloadToken((token) => token + 1);
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {toast ? (
        <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
      ) : null}
      <PageHeader
        kicker="教师治理"
        title="工单处理"
        description="仅展示本人负责课程中的内容；处置前仍需人工确认并写入审计。"
      />

      <OrnateRuleDivider className="-my-1" />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SpotlightSurface
          as="section"
          aria-label="工单队列"
          ornateCorners
          className="co-surface co-ornate-frame flex flex-col gap-3 p-4 lg:col-span-5"
        >
          <div className="relative z-10 space-y-3">
            <TabNav tabs={QUEUE_TABS} active={activeTab} onChange={changeTab} />
            <Select
              label="课程"
              value={courseId}
              options={courseOptions}
              className="max-w-xs"
              disabled={coursesState.isLoading}
              onChange={(event) => {
                setCourseId(event.target.value);
                setPage(1);
                setSelectedId(null);
              }}
            />
          </div>

          {listState.isLoading ? <LoadingSkeleton variant="list" count={4} /> : null}
          {listState.error !== null ? (
            <ErrorState message={listState.error} onRetry={listState.reload} />
          ) : null}
          {!listState.isLoading && listState.error === null && cases.length === 0 ? (
            <EmptyState
              embedded
              title={activeTab === "pending" ? "暂无待处理工单" : "暂无已处理工单"}
              description="课程问题、回答或评论发起处置后会显示在这里。"
            />
          ) : null}
          {cases.length > 0 ? (
            <ul className="relative z-10 flex flex-col gap-2.5">
              {cases.map((item, index) => {
                const isPending = ["pending", "agent_proposed", "manager_directed"].includes(item.status);
                return (
                  <li
                    key={item.id}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    className="co-stagger-in"
                  >
                    <button
                      type="button"
                      onClick={() => selectCase(item)}
                      className={`co-focusable co-card-kinetic w-full cursor-pointer rounded-lg border px-3.5 py-3 text-left ${
                        effectiveSelectedId === item.id
                          ? "border-brand-line bg-brand-soft shadow-card ring-1 ring-inset ring-brand-line"
                          : "border-line bg-canvas/90 hover:bg-panel"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2 break-words text-[14px] font-medium text-ink">
                          {isPending ? (
                            <span aria-hidden="true" className="co-pulse-ring size-1.5 shrink-0 rounded-full bg-warning text-warning" />
                          ) : null}
                          <span>工单 #{item.id} · {item.course_name}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-panel px-2 py-0.5 text-[11px] text-ink-subtle">
                          {STATUS_LABELS[item.status] ?? item.status}
                        </span>
                      </span>
                      <span className="mt-1 block break-words text-[12px] text-ink-muted">
                        {TARGET_LABELS[item.target_type] ?? item.target_type} #{item.target_id} · {item.reason}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {total > PAGE_SIZE ? (
            <div className="relative z-10">
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
            </div>
          ) : null}
        </SpotlightSurface>

        <section aria-label="工单详情" className="min-w-0 tabular-nums [overflow-wrap:anywhere] lg:col-span-7">
          <SpotlightSurface
            tone={detail?.risk_level === "high" ? "gilded" : "paper"}
            filigree
            className="co-surface co-filigree-card group flex h-full flex-col gap-4 p-5 sm:p-6"
          >
            {effectiveSelectedId === null ? (
              <EmptyState embedded title="选择工单查看详情" description="从左侧队列选择一条工单。" />
            ) : detailState.isLoading ? (
              <LoadingSkeleton variant="detail" count={3} />
            ) : detailState.error !== null ? (
              <ErrorState message={detailState.error} onRetry={detailState.reload} />
            ) : detail === null ? (
              <EmptyState embedded title="工单不存在" />
            ) : (
              <div className="relative z-10 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="co-heading flex items-center gap-2 text-[17px] text-ink">
                      <ShieldCheckIcon className="size-4.5 shrink-0 text-brand" />
                      <span>
                        工单 #{detail.id} · {TARGET_LABELS[detail.target_type] ?? detail.target_type} #{detail.target_id}
                      </span>
                    </h3>
                    <p className="mt-1 text-[12px] text-ink-subtle">
                      来源 {SOURCE_LABELS[detail.source] ?? detail.source} · 风险 {RISK_LABELS[detail.risk_level] ?? detail.risk_level} · 追踪号 {detail.trace_id ?? "—"}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-2.5 py-1 text-[11px] font-semibold text-ink">
                    {["pending", "agent_proposed", "manager_directed"].includes(detail.status) ? (
                      <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
                    ) : null}
                    {STATUS_LABELS[detail.status] ?? detail.status}
                  </span>
                </div>
                <OrnateRuleDivider className="-my-1" />
                <div className="rounded-lg border border-line bg-panel/75 p-3.5">
                  <p className="text-[13px] font-medium text-ink-muted">处置原因</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[14px] text-ink">{detail.reason}</p>
                </div>
                {detail.snapshot ? (
                  <div>
                    <p className="text-[13px] font-medium text-ink-muted">内容快照</p>
                    <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-panel p-3 font-mono text-[12px] text-ink-muted">
                      {detail.snapshot}
                    </pre>
                  </div>
                ) : null}
                {detail.decision_trace ? (
                  <div className="relative rounded-lg border border-dashed border-line bg-panel/70 py-3 pl-5 pr-3">
                    <span
                      aria-hidden="true"
                      className="co-timeline-track pointer-events-none absolute bottom-3 left-2.5 top-3 w-0.5 rounded-full bg-brand-line"
                    />
                    <p className="text-[13px] font-medium text-ink-muted">决策时间线</p>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[12px] text-ink-muted">
                      {detail.decision_trace}
                    </pre>
                  </div>
                ) : null}
                {["pending", "agent_proposed", "manager_directed"].includes(detail.status) ? (
                  <div className="flex flex-col gap-3 border-t border-line pt-4">
                    <Select
                      label="处置动作"
                      value={decision}
                      options={DECISION_OPTIONS}
                      onChange={(event) => setDecision(event.target.value)}
                    />
                    <Textarea
                      label="处置说明"
                      value={feedback}
                      maxLength={2000}
                      placeholder="说明判断依据，提交后写入审计"
                      onChange={(event) => setFeedback(event.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="danger"
                        className="co-btn-sheen"
                        disabled={feedback.trim() === ""}
                        onClick={() => setConfirming(true)}
                      >
                        提交处置
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </SpotlightSurface>
        </section>
      </div>

      <ConfirmDialog
        open={confirming}
        busy={resolving}
        danger
        title="确认提交工单处置"
        description="提交后将真实修改课程内容状态并记录决策轨迹。"
        confirmLabel="确认处置"
        onConfirm={() => void handleResolve()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
