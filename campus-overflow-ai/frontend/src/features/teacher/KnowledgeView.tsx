"use client";

// 教师知识树工作台（KN-R01~03，K-05）：知识树（大纲分析建树/手动拓宽/删叶子）+
// 教学计划（手动与周报来源）+ 周报（差距一键加入教学计划/拓宽知识树）。
// AI 建议与周报差距均须教师确认才产生写入（E-17）。
import { useCallback, useMemo, useState, type CSSProperties } from "react";

import {
  addKnowledgeNodes,
  analyzeOutline,
  createTeachingPlanItem,
  deleteKnowledgeNode,
  deleteTeachingPlanItem,
  fetchKnowledgeTree,
  fetchTeachingPlan,
  fetchWeeklyReportCsv,
  fetchWeeklyReports,
  updateTeachingPlanItem,
} from "@/api/knowledge";
import {
  Button,
  ErrorState,
  LoadingSkeleton,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { AiStarburstMark, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { MaterialsView } from "./MaterialsView";
import type {
  KnowledgeTreeNode,
  KnowledgeTreeSuggestion,
  TeachingPlanItem,
  WeeklyReport,
} from "@/shared/types/knowledge";

const OUTLINE_MAX = 20000;

const TreeNode = ({ node, depth, onDelete }: {
  node: KnowledgeTreeNode;
  depth: number;
  onDelete?: (nodeId: number) => void;
}) => (
  <li className={depth > 0 ? "ml-2 border-l border-line pl-2 sm:ml-4 sm:pl-4" : ""}>
    <div className="flex items-center gap-2 py-1">
      <span className="text-[14px] font-medium text-ink">{node.name}</span>
      {node.position !== null && (
        <span className="text-xs text-ink-subtle">{node.position === "left" ? "左" : "右"}</span>
      )}
      {node.source === "report" && (
        <span className="rounded-full border border-line bg-warning-soft px-1.5 py-0.5 text-[11px] font-semibold text-warning-ink">周报拓宽</span>
      )}
      {onDelete !== undefined && node.children.length === 0 && (
        <button
          type="button"
          className="co-focusable min-h-8 shrink-0 rounded-md border border-line bg-canvas px-2 py-1 text-xs font-medium text-danger-ink hover:bg-danger-soft"
          onClick={() => onDelete(node.id)}
        >
          删除
        </button>
      )}
    </div>
    {node.children.length > 0 && (
      <ul>
        {node.children.map((child) => (
          <TreeNode key={child.id} node={child} depth={depth + 1} onDelete={onDelete} />
        ))}
      </ul>
    )}
  </li>
);

export function KnowledgeView({ courseId }: { courseId: number }) {
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);
  const showToast = useCallback((tone: ToastTone, message: string) => {
    setToast({ tone, message });
  }, []);

  const treeState = useAsyncData(() => fetchKnowledgeTree(courseId), [courseId]);
  const planState = useAsyncData(() => fetchTeachingPlan(courseId), [courseId]);
  const reportState = useAsyncData(() => fetchWeeklyReports(courseId), [courseId]);

  const [outline, setOutline] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [suggestions, setSuggestions] = useState<KnowledgeTreeSuggestion | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [newNodeName, setNewNodeName] = useState("");
  const [planTitle, setPlanTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const reports: WeeklyReport[] = reportState.data?.items ?? [];
  const latestReport = reports[0] ?? null;
  const planItems: TeachingPlanItem[] = planState.data?.items ?? [];
  const inorderNames = useMemo(
    () => (treeState.data?.inorder ?? []).map((node) => node.name),
    [treeState.data],
  );

  const reloadAll = useCallback(() => {
    treeState.reload();
    planState.reload();
    reportState.reload();
  }, [treeState, planState, reportState]);

  async function handleAnalyze() {
    const text = outline.trim();
    if (!text) {
      showToast("error", "请先粘贴教材大纲文本");
      return;
    }
    setAnalyzing(true);
    setSuggestions(null);
    try {
      const result = await analyzeOutline({ courseId, outlineText: text });
      setSuggestions(result);
      setSelected(Object.fromEntries(result.nodes.map((node) => [node.name, true])));
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleConfirmSuggestions() {
    const names = suggestions?.nodes.filter((node) => selected[node.name]).map((node) => node.name) ?? [];
    if (names.length === 0) {
      showToast("error", "请至少勾选一个知识点");
      return;
    }
    setBusy(true);
    try {
      const result = await addKnowledgeNodes(courseId, names);
      setSuggestions(null);
      setOutline("");
      treeState.reload();
      showToast("success", `已写入 ${result.data.nodes.length} 个知识点（累计）`);
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddNode() {
    const name = newNodeName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await addKnowledgeNodes(courseId, [name]);
      setNewNodeName("");
      treeState.reload();
      showToast("success", "知识点已写入知识树");
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteNode(nodeId: number) {
    setBusy(true);
    try {
      await deleteKnowledgeNode(courseId, nodeId);
      treeState.reload();
      showToast("success", "知识点已删除");
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPlan(title: string, reportId?: number) {
    setBusy(true);
    try {
      await createTeachingPlanItem(courseId, reportId === undefined
        ? { title }
        : { title, report_id: reportId });
      if (reportId === undefined) setPlanTitle("");
      planState.reload();
      showToast("success", "已加入教学计划");
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePlan(item: TeachingPlanItem) {
    setBusy(true);
    try {
      await updateTeachingPlanItem(courseId, item.id, {
        status: item.status === "done" ? "pending" : "done",
      });
      planState.reload();
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeletePlan(item: TeachingPlanItem) {
    setBusy(true);
    try {
      await deleteTeachingPlanItem(courseId, item.id);
      planState.reload();
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleWidenFromReport(topic: string) {
    setBusy(true);
    try {
      await addKnowledgeNodes(courseId, [topic]);
      treeState.reload();
      showToast("success", `知识点「${topic}」已写入知识树`);
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleExportReport() {
    if (latestReport === null) return;
    setBusy(true);
    try {
      const blob = await fetchWeeklyReportCsv(courseId, latestReport.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `weekly-report-${courseId}-${latestReport.week_start}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast("success", "周报 CSV 已导出");
    } catch (caught) {
      showToast("error", toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  if (treeState.isLoading || planState.isLoading || reportState.isLoading) {
    return <LoadingSkeleton variant="detail" count={3} />;
  }
  if (treeState.error !== null) {
    return <ErrorState message={treeState.error} onRetry={reloadAll} />;
  }

  return (
    <div className="min-w-0 space-y-6 tabular-nums [overflow-wrap:anywhere]">
      {toast !== null && (
        <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
      )}

      {/* 教材知识库置顶：先有教材与切片，知识树与教学计划的依据才是可检索的 */}
      <MaterialsView courseId={courseId} />

      <OrnateRuleDivider className="-my-1" />

      <SpotlightSurface as="section" ornateCorners className="co-surface co-ornate-frame p-4 sm:p-5">
        <h2 className="co-heading relative z-10 mb-3 border-b border-line pb-2 text-[20px] text-ink">课程知识树</h2>
        <p className="relative z-10 mb-3 text-xs text-ink-subtle">
          知识点按二叉搜索树组织（左小右大）；学生对本树可见。AI 建议与手动新增均需教师确认后写入。
        </p>
        {inorderNames.length > 0 && (
          <p className="relative z-10 mb-3 rounded-md border border-line/80 bg-panel/70 px-3 py-1.5 text-xs text-ink-muted">
            知识点序（中序）：{inorderNames.join(" → ")}
          </p>
        )}
        <ul className="relative z-10 mb-4 overflow-x-auto rounded-lg border border-line/70 bg-canvas/85 p-3">
          {(treeState.data?.tree ?? []).map((root) => (
            <TreeNode key={root.id} node={root} depth={0} onDelete={handleDeleteNode} />
          ))}
        </ul>
        <div className="relative z-10 mb-4 flex gap-2">
          <input
            value={newNodeName}
            onChange={(event) => setNewNodeName(event.target.value)}
            placeholder="手动新增知识点名称"
            className="co-field flex-1 py-2"
            disabled={busy}
          />
          <Button variant="ghost" className="shrink-0 whitespace-nowrap" onClick={() => void handleAddNode()} disabled={busy}>
            新增
          </Button>
        </div>
        <SpotlightSurface tone="gilded" ornateCorners className="co-ai-surface relative z-10 p-4">
          <h3 className="co-heading relative z-10 mb-2 flex items-center gap-2 text-[15px] text-ink">
            <AiStarburstMark className="size-4 text-brand" />
            <span>从教材大纲建树（AI 分析）</span>
          </h3>
          <textarea
            value={outline}
            onChange={(event) => setOutline(event.target.value.slice(0, OUTLINE_MAX))}
            placeholder="粘贴教材目录或章节大纲文本，AI 将提炼知识点建议"
            rows={4}
            className="co-field relative z-10 mb-2.5 py-2"
            disabled={analyzing || busy}
          />
          <Button className="co-btn-sheen relative z-10" onClick={() => void handleAnalyze()} disabled={analyzing || busy}>
            {analyzing ? "分析中…" : "分析大纲"}
          </Button>
          {suggestions !== null && (
            <div className="relative z-10 mt-3 rounded-lg border border-brand-line/60 bg-canvas/90 p-3">
              <p className="mb-2 text-xs text-ink-subtle">{suggestions.notes}</p>
              <ul className="mb-3 space-y-1.5">
                {suggestions.nodes.map((node, index) => (
                  <li
                    key={node.name}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    className="co-stagger-in flex items-start gap-2 text-sm"
                  >
                    <label className="flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        className="mt-1 accent-brand"
                        checked={selected[node.name] === true}
                        onChange={(event) => setSelected((previous) => ({
                          ...previous, [node.name]: event.target.checked,
                        }))}
                      />
                      <span>
                        <strong>{node.name}</strong>
                        <span className="ml-2 text-xs text-ink-subtle">{node.reason}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <Button
                variant="ghost"
                onClick={() => void handleConfirmSuggestions()}
                disabled={busy}
              >
                确认写入所选知识点
              </Button>
            </div>
          )}
        </SpotlightSurface>
      </SpotlightSurface>

      <OrnateRuleDivider className="-my-1" />

      <SpotlightSurface as="section" ornateCorners className="co-surface co-ornate-frame p-4 sm:p-5">
        <h2 className="co-heading relative z-10 mb-3 border-b border-line pb-2 text-[20px] text-ink">教学计划</h2>
        <div className="relative z-10 mb-3 flex gap-2">
          <input
            value={planTitle}
            onChange={(event) => setPlanTitle(event.target.value)}
            placeholder="新增教学计划条目（如：补充进程调度讲解）"
            className="co-field flex-1 py-2"
            disabled={busy}
          />
          <Button
            variant="ghost"
            className="shrink-0 whitespace-nowrap"
            onClick={() => {
              const title = planTitle.trim();
              if (title) void handleAddPlan(title);
            }}
            disabled={busy}
          >
            加入
          </Button>
        </div>
        {planState.error ? (
          <ErrorState message={planState.error} onRetry={planState.reload} />
        ) : planItems.length === 0 ? (
          <p className="relative z-10 text-[14px] font-medium text-ink-subtle">暂无条目。</p>
        ) : (
          <ul className="relative z-10 space-y-2">
            {planItems.map((item, index) => (
              <li
                key={item.id}
                style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                className="co-stagger-in co-card-kinetic flex items-center gap-2 rounded-lg border border-line/85 bg-canvas/90 px-3 py-2 text-sm shadow-card"
              >
                <button
                  type="button"
                  onClick={() => void handleTogglePlan(item)}
                  className={item.status === "done" ? "cursor-pointer text-ink-subtle line-through" : "cursor-pointer font-medium text-ink"}
                >
                  {item.title}
                </button>
                {item.source === "report" && (
                  <span className="rounded-full border border-brand-line bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand-strong">周报</span>
                )}
                <button
                  type="button"
                  className="ml-auto co-focusable min-h-8 shrink-0 cursor-pointer rounded-md border border-line bg-canvas px-2 py-1 text-xs font-medium text-danger-ink hover:bg-danger-soft"
                  onClick={() => void handleDeletePlan(item)}
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
        )}
      </SpotlightSurface>

      <OrnateRuleDivider className="-my-1" />

      <SpotlightSurface as="section" ornateCorners className="co-surface co-ornate-frame p-4 sm:p-5">
        <h2 className="co-heading relative z-10 mb-3 border-b border-line pb-2 text-[20px] text-ink">教学周报</h2>
        <p className="relative z-10 mb-3 text-xs text-ink-subtle">
          系统每周一自动对比近 7 天学生提问与知识树生成；仅您可见。CSV 导出不含学生身份与会话信息。
        </p>
        {reportState.error ? (
          <ErrorState message={reportState.error} onRetry={reportState.reload} />
        ) : latestReport === null ? (
          <p className="relative z-10 text-[14px] font-medium text-ink-subtle">暂无周报。</p>
        ) : (
          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-panel/75 px-3.5 py-2.5">
              <p className="text-xs font-medium text-ink-muted">
                {latestReport.week_start} ~ {latestReport.week_end} · 本周提问 {latestReport.question_count} 个
              </p>
              <Button variant="ghost" onClick={() => void handleExportReport()} disabled={busy}>
                导出 CSV
              </Button>
            </div>
            <div>
              <h3 className="co-heading mb-2 text-[15px] text-ink">未覆盖主题（建议拓宽）</h3>
              {latestReport.uncovered_topics.length === 0 ? (
                <p className="text-[14px] font-medium text-ink-subtle">本周提问均命中知识树。</p>
              ) : (
                <ul className="space-y-2">
                  {latestReport.uncovered_topics.map((topic, index) => (
                    <li
                      key={topic.topic}
                      style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                      className="co-stagger-in co-card-kinetic flex flex-wrap items-center gap-2 rounded-lg border border-line/85 bg-canvas/90 px-3 py-2 text-sm shadow-card"
                    >
                      <strong>{topic.topic}</strong>
                      <span className="text-xs text-ink-subtle">
                        {topic.question_count} 次提问 · {topic.suggestion}
                      </span>
                      <span className="ml-auto flex flex-wrap gap-2">
                        <Button
                          variant="ghost"
                          onClick={() => void handleAddPlan(`拓宽知识点：${topic.topic}`, latestReport.id)}
                          disabled={busy}
                        >
                          加入教学计划
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => void handleWidenFromReport(topic.topic)}
                          disabled={busy || inorderNames.includes(topic.topic)}
                        >
                          {inorderNames.includes(topic.topic) ? "已拓宽" : "拓宽知识树"}
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="co-heading mb-2 text-[15px] text-ink">提问热力</h3>
              {latestReport.heatmap.length === 0 ? (
                <p className="text-[14px] font-medium text-ink-subtle">本周无命中知识点的提问。</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {latestReport.heatmap.map((entry, index) => (
                    <li
                      key={entry.node_id}
                      style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                      className="co-stagger-in rounded-full border border-brand-line/60 bg-brand-soft/60 px-3 py-1 text-sm text-ink"
                    >
                      {entry.node_name}
                      <span className="ml-2 font-mono text-xs text-brand-strong">{entry.question_count} 次</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="whitespace-pre-wrap rounded-lg border border-line bg-panel/80 p-3.5 text-[14px] font-medium leading-relaxed text-ink">
              {latestReport.content}
            </div>
          </div>
        )}
      </SpotlightSurface>
    </div>
  );
}
