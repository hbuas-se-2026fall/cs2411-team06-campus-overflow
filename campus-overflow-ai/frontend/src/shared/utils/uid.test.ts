import { afterEach, describe, expect, it, vi } from "vitest";

import { uid } from "./uid";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("uid", () => {
  it("安全上下文下沿用原生 randomUUID", () => {
    const randomUUID = vi.fn(() => "11111111-2222-4333-8444-555555555555");
    vi.stubGlobal("crypto", { randomUUID, getRandomValues: vi.fn() });

    expect(uid()).toBe("11111111-2222-4333-8444-555555555555");
    expect(randomUUID).toHaveBeenCalledTimes(1);
  });

  // 私有化部署常见「HTTP + 公网 IP」形态：crypto.randomUUID 不存在，
  // 旧实现直接 crypto.randomUUID() 会抛 TypeError，页面落到 "This page couldn't load"。
  it("非安全上下文（HTTP + IP）下退回 getRandomValues 且仍是合法 v4", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 7 + 3) % 256;
      return bytes;
    });
    vi.stubGlobal("crypto", { getRandomValues });

    const value = uid();

    expect(getRandomValues).toHaveBeenCalledTimes(1);
    expect(value).toMatch(UUID_V4);
  });

  it("两个 crypto 能力都缺失时仍不抛错", () => {
    vi.stubGlobal("crypto", undefined);
    expect(uid()).toMatch(UUID_V4);
  });
});
