// 沙箱使用状态：由本次任务的运行步骤推导哪些卡片「使用中」。
// 映射规则稳定可解释：编排步骤（规划/返工/撰写/自检/下发）占 ROUTER 卡，
// 工具检索步骤（a{N}-s{M}）占 MUL 卡；各自按首次出现顺序轮转分配。
// 运行中的那条步骤点亮对应卡片（渐变流动），其余保持空闲。
import type { RunStep } from "@/features/agent-chat/run-steps";

const ROUTER_KEYS = ["router-agent-1", "router-agent-2", "router-agent-3"] as const;
const MUL_KEYS = ["mul-agent-1", "mul-agent-2", "mul-agent-3", "mul-agent-4", "mul-agent-5"] as const;

/** 工具检索步骤 id 形如 a1-s1、a2-s3（轮次-计划步骤号）；其余为编排步骤。 */
const TOOL_STEP_PATTERN = /^a\d+-s\d+$/;

/** 步骤 id → 沙箱卡 key：同一 id 始终映射同一张卡，重试轮次按出现顺序继续轮转。 */
export function sandboxKeyForSteps(steps: readonly RunStep[]): Map<string, string> {
  const assignment = new Map<string, string>();
  let toolOrdinal = 0;
  let orchestrationOrdinal = 0;
  for (const step of steps) {
    if (assignment.has(step.id)) continue;
    const key = TOOL_STEP_PATTERN.test(step.id)
      ? MUL_KEYS[toolOrdinal++ % MUL_KEYS.length]
      : ROUTER_KEYS[orchestrationOrdinal++ % ROUTER_KEYS.length];
    assignment.set(step.id, key);
  }
  return assignment;
}

/** 当前「使用中」的沙箱卡 key 集合：只含运行中步骤占用的卡。 */
export function busySandboxKeys(steps: readonly RunStep[]): ReadonlySet<string> {
  const busy = new Set<string>();
  const assignment = sandboxKeyForSteps(steps);
  for (const step of steps) {
    if (step.status !== "running") continue;
    const key = assignment.get(step.id);
    if (key) busy.add(key);
  }
  return busy;
}
