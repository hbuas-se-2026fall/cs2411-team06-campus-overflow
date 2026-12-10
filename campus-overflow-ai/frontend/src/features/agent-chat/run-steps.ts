// 运行步骤视图模型：与 Agent 的 SSE step 事件一一对应（只含工具名、条数、状态）。
// 同一 id 覆盖、首次出现即定位——所以清单是「结合本次任务一步步向下展开」，
// 而不是页面里写死的固定文案。
export type RunStepStatus = "pending" | "running" | "done" | "failed";

export interface RunStep {
  id: string;
  label?: string;
  detail?: string;
  status: RunStepStatus;
}

export const RUN_STEP_STATUS_LABEL: Record<RunStepStatus, string> = {
  pending: "待执行",
  running: "进行中",
  done: "已完成",
  failed: "未通过",
};

/** 按 id 覆盖并保持首次出现顺序；新步骤追加到末尾即形成逐条展开的观感。 */
export const upsertStep = (steps: readonly RunStep[], next: RunStep): RunStep[] => {
  const index = steps.findIndex((step) => step.id === next.id);
  if (index < 0) return [...steps, next];
  const copy = [...steps];
  copy[index] = { ...copy[index], ...next };
  return copy;
};

/** 清单首行摘要：进行中的那条优先，其次看是否全部完成。 */
export const stepSummary = (steps: readonly RunStep[]): string => {
  const running = steps.find((step) => step.status === "running");
  if (running) return running.label ?? RUN_STEP_STATUS_LABEL.running;
  const failed = steps.find((step) => step.status === "failed");
  if (failed) return `${RUN_STEP_STATUS_LABEL.failed}：${failed.label ?? "步骤"}`;
  if (steps.length > 0 && steps.every((step) => step.status === "done")) return "已完成";
  return `${steps.length} 个步骤`;
};
