import { describe, expect, it } from "vitest";

import { shellKindFor } from "./shell-kind";

// 外壳选择必须只认服务端验签后的角色：任何未知/空身份都退回学生端，
// 不允许出现「端口或来源决定角色」的分支（多端并行登录踩过这个坑）。
describe("shellKindFor", () => {
  it("管理员用管理端外壳", () => {
    expect(shellKindFor("admin")).toBe("admin");
  });

  it("教师用教师端外壳", () => {
    expect(shellKindFor("teacher")).toBe("teacher");
  });

  it("学生（含认证研究生助教，后端角色仍是 student）用学生端外壳", () => {
    expect(shellKindFor("student")).toBe("student");
  });

  it("未登录 / 身份缺失用学生端外壳，不抛错", () => {
    expect(shellKindFor(null)).toBe("student");
    expect(shellKindFor(undefined)).toBe("student");
  });
});
