// 模型传输层：必须走 chat/completions（第三方网关的 Responses API 常不支持 json_schema）。
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  chat: vi.fn((id: string) => ({ transport: "chat", modelId: id })),
  fallback: vi.fn((id: string) => ({ transport: "default", modelId: id })),
}));

vi.mock("@ai-sdk/openai", () => ({
  createOpenAI: () =>
    Object.assign((id: string) => mocks.fallback(id), {
      chat: mocks.chat,
      responses: vi.fn(),
    }),
}));

import { createLanguageModel } from "../src/config";

describe("createLanguageModel", () => {
  it("用 provider.chat 而不是默认 Responses API 创建模型", () => {
    const model = createLanguageModel({
      apiKey: "test-key",
      modelId: "glm-5.3",
      baseURL: "https://gateway.example/v1",
    }) as { transport: string; modelId: string };
    expect(model.transport).toBe("chat");
    expect(model.modelId).toBe("glm-5.3");
    expect(mocks.chat).toHaveBeenCalledWith("glm-5.3");
    expect(mocks.fallback).not.toHaveBeenCalled();
  });
});
