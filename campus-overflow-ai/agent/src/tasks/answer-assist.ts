// answer_assist handler（需求 5.7 AI 辅助回答）：检索站内历史问题与课程资料后生成参考答案草稿。
// 只产出草稿文本与站内来源清单：不自动发布、不写业务数据；来源标题/链接由 handler 依据检索结果组装，
// 无检索来源时直接说明依据不足，不空转模型编造答案。
import { runPlannedTools } from "../loop/planned-tools.js";
import { generateStructured } from "../loop/self-check.js";
import { ANSWER_ASSIST_SYSTEM, buildAnswerAssistPrompt } from "../prompts/answer-assist.js";
import type { QuestionSearchResult } from "../internal-client.js";
import type { SearchKnowledgeOutput } from "../tools/search-knowledge.js";
import {
  AnswerAssistInputSchema,
  AnswerAssistModelOutputSchema,
  AnswerAssistOutputSchema,
  type AnswerAssistInput,
  type AnswerAssistOutput,
} from "../types/index.js";
import type { TaskHandler } from "./router.js";

const NO_EVIDENCE_NOTE = "检索不到可用的站内来源，依据不足，无法生成可靠参考答案。";
const WITH_EVIDENCE_NOTE = "参考答案由 AI 依据站内历史问题与课程资料生成，请自行核实、修改后再发布。";

/** 取证必需的工具：这些步骤失败说明检索链路本身有问题，必须明确报错；
 * 其余计划内工具（如 searchCourses）只补充上下文，失败可跳过、按已有证据继续作答。 */
const REQUIRED_EVIDENCE_TOOLS = new Set(["searchQuestions", "searchKnowledge"]);

interface KnowledgeHit {
  chunk_id: string;
  title?: string;
  text: string;
}

/** 收集计划内 searchQuestions / searchKnowledge 结果（按 id/chunk 去重、保序） */
const collectEvidence = (
  planSteps: readonly { stepId: string; toolName: string }[],
  stepResults: ReadonlyMap<string, unknown>,
): { questions: QuestionSearchResult[]; knowledge: KnowledgeHit[] } => {
  const questions = new Map<number, QuestionSearchResult>();
  const knowledge = new Map<string, KnowledgeHit>();
  for (const step of planSteps) {
    const result = stepResults.get(step.stepId);
    if (step.toolName === "searchQuestions" && Array.isArray(result)) {
      for (const item of result) {
        const candidate = item as QuestionSearchResult;
        if (candidate && typeof candidate.id === "number" && !questions.has(candidate.id)) {
          questions.set(candidate.id, candidate);
        }
      }
    }
    if (step.toolName === "searchKnowledge") {
      const output = result as SearchKnowledgeOutput | undefined;
      if (output && Array.isArray(output.hits)) {
        for (const hit of output.hits) {
          if (hit && typeof hit.chunk_id === "string" && !knowledge.has(hit.chunk_id)) {
            knowledge.set(hit.chunk_id, {
              chunk_id: hit.chunk_id,
              title: hit.title,
              text: hit.text,
            });
          }
        }
      }
    }
  }
  return { questions: Array.from(questions.values()), knowledge: Array.from(knowledge.values()) };
};

export const answerAssistHandler: TaskHandler<AnswerAssistInput> = {
  taskType: "answer_assist",
  inputSchema: AnswerAssistInputSchema,
  run: async (input, context) => {
    const { internalClient: client, toolRegistry } = context;
    let questions: QuestionSearchResult[] = [];
    let knowledge: KnowledgeHit[] = [];
    if (client && toolRegistry) {
      const { plan, execution } = await runPlannedTools("answer_assist", input, context);
      // 检索执行失败保持任务失败语义（明确失败，不用「依据不足」掩盖故障），但只管「取证必需」的工具：
      // answer_assist 的取证必需项是 searchQuestions；searchCourses 只是补充课程上下文，
      // 它参数写错/查不到不该让整轮回答判死（此前模型把 courseId 填进 keyword 就会整轮 500）。
      const requiredFailure = [...execution.failures.entries()]
        .find(([stepId]) => {
          const step = plan.steps.find((item) => item.stepId === stepId);
          return step !== undefined && REQUIRED_EVIDENCE_TOOLS.has(step.toolName);
        });
      if (requiredFailure) throw requiredFailure[1];
      ({ questions, knowledge } = collectEvidence(plan.steps, execution.stepResults));
    }
    // 无客户端或无命中：直接说明依据不足，不生成无来源的答案（需求 5.7）
    if (questions.length === 0 && knowledge.length === 0) {
      return AnswerAssistOutputSchema.parse({
        answerMarkdown: "",
        sources: [],
        hasInSiteEvidence: false,
        note: NO_EVIDENCE_NOTE,
      });
    }
    const modelOutput = await generateStructured({
      repairBudget: context.runContext.repairBudget,
      feedback: context.feedback,
      signal: context.runContext.signal,
      model: context.model,
      schema: AnswerAssistModelOutputSchema,
      system: ANSWER_ASSIST_SYSTEM,
      prompt: buildAnswerAssistPrompt(
        input,
        JSON.stringify(questions.map((item) => ({ id: item.id, title: item.title }))),
        JSON.stringify(knowledge.map((hit) => ({
          chunk_id: hit.chunk_id,
          title: hit.title ?? "课程资料",
          text: hit.text.slice(0, 400),
        }))),
      ),
    });
    const questionById = new Map(questions.map((item) => [item.id, item]));
    const knowledgeByChunk = new Map(knowledge.map((hit) => [hit.chunk_id, hit]));
    // 来源清单只保留命中站内检索结果的标识：标题/链接由站内数据组装，模型无法编造
    const sources: AnswerAssistOutput["sources"] = [];
    for (const id of modelOutput.citedQuestionIds) {
      const item = questionById.get(id);
      if (item && !sources.some((source) => source.kind === "question" && source.id === id)) {
        sources.push({ kind: "question", id: item.id, title: item.title, url: `/questions/${item.id}` });
      }
    }
    for (const chunkId of modelOutput.citedKnowledgeChunks) {
      const hit = knowledgeByChunk.get(chunkId);
      if (hit && !sources.some((source) => source.chunkId === chunkId)) {
        sources.push({ kind: "knowledge", chunkId: hit.chunk_id, title: hit.title ?? "课程资料" });
      }
    }
    const hasInSiteEvidence = sources.length > 0;
    return AnswerAssistOutputSchema.parse({
      answerMarkdown: modelOutput.answerMarkdown,
      sources,
      hasInSiteEvidence,
      note: hasInSiteEvidence ? WITH_EVIDENCE_NOTE : NO_EVIDENCE_NOTE,
    });
  },
};
