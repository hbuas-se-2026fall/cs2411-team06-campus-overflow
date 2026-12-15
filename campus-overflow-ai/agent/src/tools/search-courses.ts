// 站内课程检索工具（plan.md §5：GET /internal/agent/courses/search，低风险只读）
import { z } from "zod";

import type { InternalClient } from "../internal-client.js";
import type { AgentTool } from "./registry.js";

/** 模型常把「课程范围」误写成数字（如把 courseId 填进 keyword）。
 * 数字本身是有效的检索线索（课程编号），直接转字符串即可，不必让整轮问答判失败。 */
const coercedKeyword = z.preprocess(
  (value) => {
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value === "string") return value.trim();
    return value;
  },
  z.string().min(1).max(100),
);

/** 同理：limit 可能被写成 "5" 这样的数字串，能解析就解析，解析不了交给 zod 报错。 */
const coercedLimit = z.preprocess(
  (value) => {
    if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
    return value;
  },
  z.number().int().min(1).max(20),
);

const SearchCoursesInputSchema = z.object({
  keyword: coercedKeyword.describe("课程名称或编号关键词（可传课程 id/编号的字符串形式）"),
  limit: coercedLimit.default(5).describe("返回条数上限"),
});

export const createSearchCoursesTool = (client: InternalClient): AgentTool => ({
  name: "searchCourses",
  description: "按关键词检索站内课程，用于获取课程上下文（只读，低风险）",
  riskLevel: "low",
  inputSchema: SearchCoursesInputSchema,
  execute: async (input, context) => {
    // AI SDK 已按 inputSchema 校验模型入参，这里复用同一 schema 收敛类型
    const parsed = SearchCoursesInputSchema.parse(input);
    return client.searchCourses({ keyword: parsed.keyword, limit: parsed.limit }, context.traceId);
  },
});
