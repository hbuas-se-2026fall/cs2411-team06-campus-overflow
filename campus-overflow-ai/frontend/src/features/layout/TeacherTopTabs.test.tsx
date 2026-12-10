import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/teacher",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

import { teacherTopTabActive, TeacherTopTabs } from "./TeacherTopTabs";

beforeEach(() => {
  mocks.pathname = "/teacher";
});

afterEach(() => {
  cleanup();
});

describe("teacherTopTabActive", () => {
  it("教师区子页点亮教师端，教学助手区点亮教学助手", () => {
    expect(teacherTopTabActive("/teacher", "/teacher")).toBe(true);
    expect(teacherTopTabActive("/teacher", "/teacher/courses")).toBe(true);
    expect(teacherTopTabActive("/teacher", "/teacher/courses/12/knowledge")).toBe(true);
    expect(teacherTopTabActive("/teacher", "/teacher/assistant")).toBe(false);
    expect(teacherTopTabActive("/teacher/assistant", "/teacher/assistant")).toBe(true);
    expect(teacherTopTabActive("/teacher/assistant", "/teacher/assistant/")).toBe(true);
    expect(teacherTopTabActive("/teacher/assistant", "/teacher/courses")).toBe(false);
  });

  it("前缀相近或公开页路径不误判（两页签都不点亮）", () => {
    for (const path of ["/teachers-help", "/teacher2", "/questions/15", "/"]) {
      expect(teacherTopTabActive("/teacher", path)).toBe(false);
      expect(teacherTopTabActive("/teacher/assistant", path)).toBe(false);
    }
    expect(teacherTopTabActive("/teacher/assistant", "/teacher/assistant-x")).toBe(false);
    expect(teacherTopTabActive("/teacher", "/teacher/assistant-x")).toBe(true);
  });
});

describe("TeacherTopTabs", () => {
  it("两页签均为可点击链接，互指教师端与教学助手", () => {
    render(<TeacherTopTabs />);
    expect(screen.getByRole("link", { name: "教师端" }).getAttribute("href")).toBe("/teacher");
    expect(screen.getByRole("link", { name: "教学助手" }).getAttribute("href")).toBe(
      "/teacher/assistant",
    );
  });

  it("在 /teacher：教师端激活（brand 绿色条带），教学助手不激活", () => {
    mocks.pathname = "/teacher/courses";
    render(<TeacherTopTabs />);

    const active = screen.getByRole("link", { name: "教师端" });
    expect(active.getAttribute("aria-current")).toBe("page");
    expect(active.className).toContain("text-brand");
    expect(active.querySelector("span.bg-brand")).toBeTruthy();

    const other = screen.getByRole("link", { name: "教学助手" });
    expect(other.getAttribute("aria-current")).toBeNull();
    expect(other.className).toContain("text-ink-muted");
    expect(other.querySelector("span.bg-brand")).toBeNull();
  });

  it("在 /teacher/assistant：教学助手激活、教师端不激活", () => {
    mocks.pathname = "/teacher/assistant";
    render(<TeacherTopTabs />);

    expect(screen.getByRole("link", { name: "教学助手" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("link", { name: "教师端" }).getAttribute("aria-current")).toBeNull();
  });

  it("公开页（bareContent 外壳）两页签都不激活", () => {
    mocks.pathname = "/questions/15";
    render(<TeacherTopTabs />);
    expect(screen.getByRole("link", { name: "教师端" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("link", { name: "教学助手" }).getAttribute("aria-current")).toBeNull();
  });
});
