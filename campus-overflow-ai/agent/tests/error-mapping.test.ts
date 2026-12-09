import { describe, expect, it, vi } from "vitest";

import { toErrorResponse } from "../src/routes/support";

describe("错误映射", () => {
  it("上游通道限流给出可读文案，不暴露英文原文", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const mapped = toErrorResponse(new Error("AI_APICallError: Channel rate limit reached for model"));
    expect(mapped).toEqual({ status: 503, message: "模型通道繁忙，请稍后再试" });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
