// searchCourses 入参宽容度：模型常把「课程范围」误写成数字填进 keyword（deepseek 实测），
// 这类可修复的写法应被归一化，而不是让整轮 answer_assist 判参数校验失败。
import { describe, it, expect, vi } from "vitest";

import { createSearchCoursesTool } from "../src/tools/search-courses.js";
import { asTraceId, asAgentRunId } from "../src/types/index.js";

const context = { traceId: asTraceId("courses-test"), agentRunId: asAgentRunId("run") };

const buildTool = () => {
  const searchCourses = vi.fn(async () => ({ items: [] }));
  const tool = createSearchCoursesTool({ searchCourses } as never);
  return { tool, searchCourses };
};

describe("searchCourses 入参归一", () => {
  it("keyword 收到数字时转成字符串（模型把 courseId 填进 keyword）", async () => {
    const { tool, searchCourses } = buildTool();
    const parsed = tool.inputSchema!.parse({ keyword: 7, limit: 3 });

    expect(parsed).toEqual({ keyword: "7", limit: 3 });
    await tool.execute!(parsed, context);
    expect(searchCourses).toHaveBeenCalledWith({ keyword: "7", limit: 3 }, "courses-test");
  });

  it("keyword 前后空白被裁掉，limit 收到数字串时解析为数字", async () => {
    const { tool } = buildTool();
    expect(tool.inputSchema!.parse({ keyword: "  数据结构  ", limit: "5" }))
      .toEqual({ keyword: "数据结构", limit: 5 });
  });

  it("limit 缺省为 5；keyword 为空串仍然拒绝（不放过真空参）", () => {
    const { tool } = buildTool();
    expect(tool.inputSchema!.parse({ keyword: "CS101" })).toEqual({ keyword: "CS101", limit: 5 });
    expect(() => tool.inputSchema!.parse({ keyword: "   " })).toThrow();
    expect(() => tool.inputSchema!.parse({ keyword: 7, limit: 0 })).toThrow();
  });
});
