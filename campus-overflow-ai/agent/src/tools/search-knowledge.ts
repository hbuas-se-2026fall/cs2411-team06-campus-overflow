/** 课程教材 RAG 只读工具：课程在请求边界绑定，模型不能通过参数换课程。 */

import { z } from "zod";

import type { RagIndex } from "../knowledge/rag/index.js";
import type { AgentTool, ToolExecutionContext } from "./registry.js";

const SearchKnowledgeInputSchema = z.object({
  // 计划步骤偶尔漏填 query：schema 留可选并在执行时软失败，避免一次漏参就让整轮问答报错；
  // 对计划层的必填声明由 requiredArgs 承担（见下），否则 required 为空会让模型认为可以不写。
  query: z.string().min(1).max(200).optional().describe("要检索的课程问题或关键词（必填）"),
  limit: z.number().int().min(1).max(5).default(3).describe("返回卡片数上限，每张卡片最多含摘要与正文两条"),
}).strict();

export interface SearchKnowledgeOutput {
  configured: boolean;
  hits: {
    chunk_id: string;
    card_id: string;
    kind: "summary" | "body";
    title?: string;
    text: string;
    score: number;
  }[];
  degraded?: boolean;
}

export const createSearchKnowledgeTool = (
  getIndex: (courseId: number) => Promise<RagIndex | undefined>,
  courseId: number,
  verifyAccess?: (context: ToolExecutionContext) => Promise<unknown>,
): AgentTool => ({
  name: "searchKnowledge",
  description: "检索当前课程教材的摘要与正文片段，返回卡片 id、标题与原文片段，用于回答前取证（只读，低风险）",
  riskLevel: "low",
  inputSchema: SearchKnowledgeInputSchema,
  // schema 里 query 是 optional（缺参软失败，不让整轮 500），但对计划层必须声明显式必填：
  // 否则 required 为空，模型就会像 515185e 之前那样漏写检索词导致空检索。
  requiredArgs: ["query"],
  execute: async (input, context): Promise<SearchKnowledgeOutput> => {
    const parsed = SearchKnowledgeInputSchema.parse(input);
    // 课程 ID 来自请求边界；先用用户凭证确认课程资料权限，再构建/读取索引。
    if (verifyAccess) await verifyAccess(context);
    const query = parsed.query?.trim();
    if (!query) {
      // 缺参数不抛错：让模型看到「没有证据」而不是整轮 500，再由它自行重试或换答法
      console.error(JSON.stringify({ event: "rag_tool_missing_query", course_id: courseId }));
      return { configured: true, hits: [], degraded: true };
    }
    let index: RagIndex | undefined;
    try {
      index = await getIndex(courseId);
    } catch (error) {
      console.error(JSON.stringify({
        event: "rag_tool_index_failed",
        course_id: courseId,
        reason: (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").slice(0, 200),
      }));
      return { configured: false, hits: [], degraded: true };
    }
    if (!index) return { configured: false, hits: [] };
    try {
      const result = await index.searchMany([query], {
        topK: parsed.limit,
        topN: 20,
        courseId,
      });
      // 重排失败已回退 RRF；这里只记录脱敏诊断，不把整次检索标记为降级。
      if (result.diagnostics.rerankError) {
        console.error(JSON.stringify({
          event: "rag_rerank_degraded",
          course_id: courseId,
          candidates: result.diagnostics.rerankCandidates,
          reason: result.diagnostics.rerankError,
        }));
      }
      return {
        configured: true,
        hits: result.hits.map(hit => ({
          chunk_id: hit.chunkId,
          card_id: hit.cardId,
          kind: hit.kind,
          title: hit.title,
          text: hit.text.slice(0, 800),
          score: Number(hit.score.toFixed(6)),
        })),
      };
    } catch (error) {
      console.error(JSON.stringify({
        event: "rag_tool_search_failed",
        course_id: courseId,
        reason: (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").slice(0, 200),
      }));
      // 教材检索失败不阻断问答：返回空结果，模型可回退课程卡片或普通问答。
      return { configured: true, hits: [], degraded: true };
    }
  },
});
