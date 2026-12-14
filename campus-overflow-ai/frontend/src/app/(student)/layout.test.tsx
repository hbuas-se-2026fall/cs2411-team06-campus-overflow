import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  me: null as { role: "student" | "teacher" | "admin" } | null,
}));

vi.mock("@/shared/utils/server-auth", () => ({ getServerMe: async () => mocks.me }));

// 三副外壳与顶栏各自单测；这里只断言「按角色选对壳、且公开页不重复套 <main>」
vi.mock("@/features/layout/AdminShell", () => ({
  AdminShell: ({ children, bareContent }: { children: ReactNode; bareContent?: boolean }) => (
    <div data-shell="admin" data-bare={String(bareContent ?? false)}>
      {children}
    </div>
  ),
}));
vi.mock("@/features/layout/TeacherShell", () => ({
  TeacherShell: ({ children, bareContent }: { children: ReactNode; bareContent?: boolean }) => (
    <div data-shell="teacher" data-bare={String(bareContent ?? false)}>
      {children}
    </div>
  ),
}));
vi.mock("@/features/layout/TopNav", () => ({
  TopNav: () => <div data-shell="student" />,
}));

import { AdminShell } from "@/features/layout/AdminShell";
import { TeacherShell } from "@/features/layout/TeacherShell";

import StudentLayout from "./layout";

// layout 是 async 组件：直接 await 拿到元素树，按 type 判断用了哪副外壳
async function shellOf(role: "student" | "teacher" | "admin" | null) {
  mocks.me = role === null ? null : { role };
  const element = (await StudentLayout({
    children: null,
  })) as ReactElement<{ bareContent?: boolean }>;
  const shell =
    element.type === AdminShell
      ? "admin"
      : element.type === TeacherShell
        ? "teacher"
        : "student";
  return { shell, bareContent: element.props.bareContent };
}

describe("StudentLayout：公开 / 中性页面按身份换外壳", () => {
  it("管理员套管理端外壳（侧栏常驻，管理端进 /me、/notifications 不再掉回学生端）", async () => {
    expect((await shellOf("admin")).shell).toBe("admin");
  });

  it("教师套教师端外壳", async () => {
    expect((await shellOf("teacher")).shell).toBe("teacher");
  });

  it("学生与未登录（含伪造 Cookie 退回的身份）留在学生端顶栏", async () => {
    for (const role of ["student", null] as const) {
      const { shell, bareContent } = await shellOf(role);
      expect(shell).toBe("student");
      expect(bareContent).toBeUndefined();
    }
  });

  it("借用管理端 / 教师端外壳时不二次包裹内容区 <main>", async () => {
    expect((await shellOf("admin")).bareContent).toBe(true);
    expect((await shellOf("teacher")).bareContent).toBe(true);
  });
});
