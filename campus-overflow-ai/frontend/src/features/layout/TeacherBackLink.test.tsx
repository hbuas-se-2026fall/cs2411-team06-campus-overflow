import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  me: null as unknown,
  assistantCourseIds: [] as number[],
  pathname: "/teacher/courses",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { me: unknown; assistantCourseIds: number[] }) => unknown) =>
    selector({ me: mocks.me, assistantCourseIds: mocks.assistantCourseIds }),
}));

import type { UserMe } from "@/shared/types/auth";

import { shellReturnNavFor, TeacherBackLink } from "./TeacherBackLink";

function user(patch: Partial<UserMe>): UserMe {
  return {
    id: 7,
    username: "someone",
    email: "someone@campus.edu",
    role: "teacher",
    status: "active",
    ban_reason: null,
    identity_type: "undergraduate",
    reputation_score: 0,
    bio: null,
    avatar_url: null,
    created_at: "2026-09-01T10:00:00+08:00",
    ...patch,
  };
}

beforeEach(() => {
  mocks.me = user({ role: "teacher" });
  mocks.assistantCourseIds = [];
  mocks.pathname = "/teacher/courses";
});

afterEach(() => {
  cleanup();
});

describe("shellReturnNavFor", () => {
  it("教师站在 /teacher/** 内不给返回入口（自身即工作台）", () => {
    expect(shellReturnNavFor("teacher", false, "/teacher")).toBeNull();
    expect(shellReturnNavFor("teacher", false, "/teacher/courses")).toBeNull();
    expect(shellReturnNavFor("teacher", false, "/teacher/courses/12/knowledge")).toBeNull();
  });

  it("教师落在公开页时回教师工作台", () => {
    expect(shellReturnNavFor("teacher", false, "/")).toEqual({
      label: "← 返回教师端",
      href: "/teacher",
    });
    expect(shellReturnNavFor("teacher", false, "/me")?.href).toBe("/teacher");
  });

  it("前缀相近但不属于教师区的路径不误判", () => {
    expect(shellReturnNavFor("teacher", false, "/teachers-help")?.href).toBe("/teacher");
  });

  it("认证助教无论在教师区还是公开页都回学生端", () => {
    expect(shellReturnNavFor("student", true, "/teacher/courses")).toEqual({
      label: "← 返回学生端",
      href: "/",
    });
    expect(shellReturnNavFor("student", true, "/me")?.href).toBe("/");
  });

  it("管理员不进教师端，公开页走管理端外壳，因此没有教师壳返回项", () => {
    expect(shellReturnNavFor("admin", false, "/me")).toBeNull();
    expect(shellReturnNavFor("admin", false, "/teacher/courses")).toBeNull();
  });

  it("普通学生与未登录身份没有返回项", () => {
    expect(shellReturnNavFor("student", false, "/me")).toBeNull();
    expect(shellReturnNavFor(null, false, "/me")).toBeNull();
    expect(shellReturnNavFor(undefined, false, "/")).toBeNull();
  });
});

describe("TeacherBackLink", () => {
  it("教师在教师区内不显示返回项", () => {
    render(<TeacherBackLink />);

    expect(screen.queryByRole("link", { name: "← 返回学生端" })).toBeNull();
    expect(screen.queryByRole("link", { name: "← 返回教师端" })).toBeNull();
  });

  it("教师落在公开页显示「← 返回教师端」，指向 /teacher", () => {
    mocks.pathname = "/";
    render(<TeacherBackLink />);

    expect(screen.getByRole("link", { name: "← 返回教师端" }).getAttribute("href")).toBe(
      "/teacher",
    );
    expect(screen.queryByRole("link", { name: "← 返回学生端" })).toBeNull();
  });

  it("管理员不显示返回学生端（ADR-017：管理员不进教师端）", () => {
    mocks.me = user({ role: "admin" });
    mocks.pathname = "/me";
    render(<TeacherBackLink />);

    expect(screen.queryByRole("link", { name: "← 返回学生端" })).toBeNull();
    expect(screen.queryByRole("link", { name: "← 返回教师端" })).toBeNull();
  });

  it("认证研究生助教显示返回学生端", () => {
    mocks.me = user({
      role: "student",
      identity_type: "postgraduate",
    });
    mocks.assistantCourseIds = [1];
    render(<TeacherBackLink />);

    expect(screen.getByRole("link", { name: "← 返回学生端" }).getAttribute("href")).toBe("/");
  });

  it("未认证研究生不显示返回学生端", () => {
    mocks.me = user({
      role: "student",
      identity_type: "postgraduate",
    });
    render(<TeacherBackLink />);

    expect(screen.queryByRole("link", { name: "← 返回学生端" })).toBeNull();
  });
});
