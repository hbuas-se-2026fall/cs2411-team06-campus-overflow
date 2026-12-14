import { RunStoppedError } from "./abort.js";

/** 整轮任务截止时间：glm-5.3 规划+生成+审查链路常超过 180s（answer-assist 生产 504 的来源），
 * 运维可用 AGENT_RUN_DEADLINE_MS 放宽（60s–600s），缺省保持 180s 不变。 */
export const resolveRunDeadlineMs = (env: NodeJS.ProcessEnv = process.env): number => {
  const raw = Number(env.AGENT_RUN_DEADLINE_MS ?? "");
  return Number.isInteger(raw) && raw >= 60_000 && raw <= 600_000 ? raw : 180_000;
};

export const createRunControl = (parent: AbortSignal) => {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => controller.abort(new RunStoppedError("cancelled"));
  parent.addEventListener("abort", cancel, { once: true });
  if (parent.aborted) cancel();
  return {
    signal: controller.signal,
    start: () => {
      if (!timer && !controller.signal.aborted) {
        timer = setTimeout(() => controller.abort(new RunStoppedError("timeout")), resolveRunDeadlineMs());
      }
    },
    cancel,
    dispose: () => { clearTimeout(timer); parent.removeEventListener("abort", cancel); },
  };
};
export type RunControl = ReturnType<typeof createRunControl>;
