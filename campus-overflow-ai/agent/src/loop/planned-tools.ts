import type { LanguageModel } from "ai";

import type { RunContext, RunTaskKind } from "../observability/run-context.js";
import type { PlanAudit } from "../observability/persistent-audit.js";
import { buildPlanPrompt, buildPlanningSystem, buildToolListJson } from "../prompts/planning.js";
import { createToolRegistry, type ToolRegistry } from "../tools/registry.js";
import { executePlan, PlanExecutionError } from "./plan-executor.js";
import { generatePlan } from "./plan-generator.js";
import type { RunControlGate } from "./run-control-gate.js";
import { readPlanParallelEnabled } from "../runtime-config.js";
import { loadSkillInjection, type SkillSource } from "../skills/workflow-skills.js";
import { COMMON_READ_TOOLS, roleActionNames } from "../auth/role-capabilities.js";

const READ_TOOLS = [...COMMON_READ_TOOLS, ...roleActionNames("admin")];
const TASK_TOOLS: Record<RunTaskKind, readonly string[]> = {
  chat: READ_TOOLS,
  suggest_tags: ["fetchTags"],
  similar_questions: ["searchCourses", "searchQuestions"],
  answer_assist: ["searchCourses", "searchQuestions", "searchKnowledge"],
  doc_draft: ["searchCourses", "searchQuestions"],
  moderation_scan: ["fetchModerationTarget"],
  knowledge_tree: ["fetchKnowledgeTree"],
};
const REQUIRED_TOOLS: Record<RunTaskKind, readonly string[]> = {
  chat: [], suggest_tags: ["fetchTags"], similar_questions: ["searchQuestions"],
  answer_assist: ["searchQuestions"], doc_draft: ["searchQuestions"], moderation_scan: ["fetchModerationTarget"],
  knowledge_tree: ["fetchKnowledgeTree"],
};
const TASK_HINTS: Record<RunTaskKind, string> = {
  chat: "回答用户的课程学习问题，课程教材问题优先用 searchKnowledge 检索取证，再按需展开卡片或正文；站内资料和公开网络来源都要在权限内使用，网络搜索只发送公开关键词，不发送私人或受限正文",
  suggest_tags: "检索词表，为用户的问题推荐标签",
  similar_questions: "为用户的问题检索站内相似问题",
  answer_assist: "为用户的问题检索站内历史问题与课程资料，撰写参考答案草稿",
  doc_draft: "为课程讲解草稿收集站内参考问题",
  moderation_scan: "读取请求指定的正文，为内容风险评估提供依据",
  knowledge_tree: "读取课程现有知识树，为教材大纲分析提供去重依据",
};

/** 规划与执行的进度通知：只含步骤标识与工具名，供 SSE 逐步展示运行过程。 */
export type PlanProgress =
  | { kind: "planned"; steps: readonly { stepId: string; objective: string; toolName: string }[] }
  | { kind: "stepStarted"; stepId: string; toolName: string };

interface PlanningContext {
  feedback?: readonly string[];
  audit?: PlanAudit;
  model: LanguageModel;
  runContext: RunContext;
  toolRegistry?: ToolRegistry;
  runControl?: RunControlGate;
  /** 工作流 skill 只读来源（T-22C）；缺省或关闭开关时不注入。 */
  internalClient?: SkillSource;
  /** 进度回调：计划生成完以及每个步骤开始前各触发一次；不改变执行语义。 */
  onProgress?: (event: PlanProgress) => void;
}

/** 模型计划里「该写没写」的检索词：undefined/null/空白串都算漏写 */
const isBlankArg = (value: unknown): boolean =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/** 任务范围与检索词由服务端输入确定，模型不能通过改写参数扩大查询；
 * 漏写课程参数/检索词时由服务端直接钉死（缺省查询会扩大到全站、漏词会让必填校验降级成整轮失败，不能放行；
 * 显式改写范围仍按越界失败）。 */
const assertTaskScope = (
  kind: RunTaskKind, input: Record<string, unknown>, tool: string, args: Readonly<Record<string, unknown>>,
): void => {
  if ((kind === "doc_draft" || kind === "similar_questions" || kind === "answer_assist") && tool === "searchQuestions") {
    if (input.courseId !== undefined && args.courseId !== input.courseId) {
      if (args.courseId === undefined) {
        // args 由 resolveArgs 新建并会在断言后进入工具入参解析，这里补上即钉死检索范围
        (args as Record<string, unknown>).courseId = input.courseId;
      } else {
        throw new PlanExecutionError("检索计划必须保留请求指定的课程范围");
      }
    }
    // keyword 是 searchQuestions 必填：漏写会降级进 failures，对 answer_assist/similar_questions 就是整轮 500；
    // 检索词可由任务标题（doc_draft 是 topic）钉死，模型显式写的关键词仍保留（允许提炼）
    if (isBlankArg(args.keyword)) {
      const seed = kind === "doc_draft" ? input.topic : input.questionTitle;
      if (typeof seed === "string" && seed.trim() !== "") {
        (args as Record<string, unknown>).keyword = seed.trim().slice(0, 100);
      }
    }
  }
  if (kind === "answer_assist" && tool === "searchKnowledge") {
    if (input.courseId === undefined) {
      throw new PlanExecutionError("课程资料检索必须在请求课程范围内");
    }
    // query 缺参是软失败（空检索），钉死为问题标题让课程资料取证不因漏词落空
    if (isBlankArg(args.query) && typeof input.questionTitle === "string" && input.questionTitle.trim() !== "") {
      (args as Record<string, unknown>).query = input.questionTitle.trim().slice(0, 200);
    }
  }
  if (kind === "moderation_scan" && tool === "fetchModerationTarget"
    && (args.targetType !== input.targetType || args.targetId !== input.targetId)) {
    throw new PlanExecutionError("扫描计划必须保持请求指定的内容目标");
  }
};

/** 所有生产入口共用模型规划、任务工具裁剪及运行预算；这里只执行工具，不生成最终回答。 */
export const runPlannedTools = async (
  kind: RunTaskKind,
  input: Record<string, unknown>,
  context: PlanningContext,
) => {
  if (!context.toolRegistry) throw new PlanExecutionError("缺少请求级工具注册表");
  await context.toolRegistry.checkLifecycle("beforePlan", context.runContext);
  const registry = createToolRegistry();
  for (const tool of context.toolRegistry.listTools()) {
    if (TASK_TOOLS[kind].includes(tool.name) && tool.execute && tool.riskLevel === "low") registry.registerTool(tool);
  }
  const requiredTools = REQUIRED_TOOLS[kind];
  // 模型调用前检查：暂停在此停住；引导词作为独立段落注入本次规划提示。
  await context.runControl?.checkpoint();
  const guidance = context.runControl?.takeGuidance() ?? [];
  const courseId = typeof input.courseId === "number" ? input.courseId : undefined;
  // 历史有效路径：默认关闭，失败降级为空，不阻塞计划生成（T-22C）
  const skills = context.internalClient
    ? await loadSkillInjection(
      context.internalClient, kind, courseId, context.runContext.traceId,
    )
    : [];
  const plan = await generatePlan({
    model: context.model, registry, requiredTools,
    signal: context.runContext.signal,
    repairBudget: context.runContext.repairBudget,
    system: buildPlanningSystem(TASK_HINTS[kind]),
    prompt: buildPlanPrompt(JSON.stringify(input), buildToolListJson(registry), [
      ...requiredTools.map((name) => `必须包含至少一次 ${name}`),
      "输入有 courseId 时，searchQuestions 必须保留该 courseId（可用 $input.courseId）",
      "moderation_scan 必须用原 targetType/targetId，可引用 $input.targetType/$input.targetId",
      "searchQuestions 必须提供 keyword（可从输入标题提炼，须符合工具长度约束）；不得改变任务指定的课程或目标",
      ...(context.feedback?.length ? [`上一轮未通过：${context.feedback.join(",")}，请重新制定只读计划并修正结果`] : []),
    ], guidance, skills),
  });
  await context.audit?.recordPlan(plan);
  context.onProgress?.({ kind: "planned", steps: plan.steps.map((step) => ({
    stepId: step.stepId, objective: step.objective, toolName: step.toolName })) });
  if (plan.steps.some(step => step.toolName === "searchWeb" || step.toolName === "readWebPage")) context.runContext.evidence.markWebRetrieval();
  const execution = await executePlan(plan, {
    audit: context.audit,
    registry, input, toolContext: { ...context.runContext, source: kind === "moderation_scan" ? "patrol" : "chat" }, requiredTools,
    assertArgs: (tool, args) => assertTaskScope(kind, input, tool, args),
    beforeStep: async (step) => {
      context.onProgress?.({ kind: "stepStarted", stepId: step.stepId, toolName: step.toolName });
      await context.runControl?.checkpoint();
    },
    // 全局开关来自后端配置；读取失败按默认关闭（ADR-010）
    parallel: await readPlanParallelEnabled(context.runContext.traceId),
  });
  for (const step of plan.steps) if (execution.stepResults.has(step.stepId)) {
    context.runContext.evidence.record(step.toolName, execution.stepResults.get(step.stepId));
  }
  return { plan, execution };
};
