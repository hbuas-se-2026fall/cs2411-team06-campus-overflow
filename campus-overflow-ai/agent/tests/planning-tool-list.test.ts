// 计划工具清单的必填声明：模型漏写关键参数的真实原因是清单里 required 为空。
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { buildToolListJson } from "../src/prompts/planning.js";
import { createToolRegistry } from "../src/tools/registry.js";
import { createSearchKnowledgeTool } from "../src/tools/search-knowledge.js";

interface ToolListItem {
  name: string;
  required: string[];
}

const listOf = (registry: ReturnType<typeof createToolRegistry>): ToolListItem[] =>
  JSON.parse(buildToolListJson(registry)) as ToolListItem[];

describe("计划工具清单的必填声明", () => {
  it("searchKnowledge 的 query 虽在 schema 里可选，仍要向计划层声明必填", () => {
    const registry = createToolRegistry();
    registry.registerTool(createSearchKnowledgeTool(async () => undefined, 1));
    const item = listOf(registry).find(entry => entry.name === "searchKnowledge");
    expect(item?.required).toContain("query");
  });

  it("未声明 requiredArgs 的工具按 schema 的 required 输出", () => {
    const registry = createToolRegistry();
    registry.registerTool({
      name: "demoTool",
      description: "演示工具",
      riskLevel: "low",
      inputSchema: z.object({ title: z.string(), limit: z.number().optional() }),
      execute: async () => ({}),
    });
    const item = listOf(registry).find(entry => entry.name === "demoTool");
    expect(item?.required).toEqual(["title"]);
  });
});
