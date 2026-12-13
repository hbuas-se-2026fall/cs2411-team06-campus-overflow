import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listCourses: vi.fn(),
  fetchTeacherModerationCases: vi.fn(),
  fetchTeacherModerationCase: vi.fn(),
  resolveTeacherModerationCase: vi.fn(),
}));

vi.mock("@/api/courses", () => ({
  listCourses: mocks.listCourses,
}));
vi.mock("@/api/governance", () => ({
  fetchTeacherModerationCases: mocks.fetchTeacherModerationCases,
  fetchTeacherModerationCase: mocks.fetchTeacherModerationCase,
  resolveTeacherModerationCase: mocks.resolveTeacherModerationCase,
}));

import { TeacherModerationView } from "./TeacherModerationView";

const CASE = {
  id: 42,
  target_type: "question",
  target_id: 9,
  risk_level: "medium",
  source: "teacher",
  reason: "课程内不当内容",
  status: "pending",
  decision_source: null,
  resolution: null,
  resolved_by: null,
  resolved_at: null,
  trace_id: "trace-42",
  agent_run_id: null,
  created_at: "2026-12-08T10:00:00",
  updated_at: "2026-12-08T10:00:00",
  snapshot: "{\"course_id\":1}",
  manager_feedback: null,
  agent_decision: null,
  decision_trace: "created",
  course_id: 1,
  course_name: "数据结构",
};

describe("TeacherModerationView", () => {
  beforeEach(() => {
    mocks.listCourses.mockReset().mockResolvedValue({
      items: [{ id: 1, name: "数据结构" }],
      total: 1,
      page: 1,
      page_size: 100,
    });
    mocks.fetchTeacherModerationCases.mockReset().mockResolvedValue({
      items: [CASE],
      total: 1,
      page: 1,
      page_size: 12,
    });
    mocks.fetchTeacherModerationCase.mockReset().mockResolvedValue(CASE);
    mocks.resolveTeacherModerationCase.mockReset().mockResolvedValue({
      data: { ...CASE, status: "executed" },
      message: "工单处置完成",
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("加载本人课程范围工单并展示 5/7 双栏详情", async () => {
    render(<TeacherModerationView />);

    expect(await screen.findByText("工单 #42 · 数据结构")).toBeTruthy();
    expect(within(screen.getByLabelText("工单队列")).getByText(/question #9/)).toBeTruthy();
    expect(mocks.fetchTeacherModerationCases).toHaveBeenCalledWith({
      page: 1,
      page_size: 12,
      status: "pending",
      course_id: undefined,
    });
    expect(screen.getByLabelText("工单队列").className).toContain("lg:col-span-5");
    expect(screen.getByLabelText("工单详情").className).toContain("lg:col-span-7");
  });

  it("课程与已处理 Tab 均参与服务端筛选", async () => {
    render(<TeacherModerationView />);
    await screen.findByText("工单 #42 · 数据结构");
    await waitFor(() => {
      expect((screen.getByLabelText("课程") as HTMLSelectElement).disabled).toBe(false);
    });
    fireEvent.change(screen.getByLabelText("课程"), { target: { value: "1" } });
    await waitFor(() => expect(mocks.fetchTeacherModerationCases).toHaveBeenLastCalledWith(
      expect.objectContaining({ course_id: 1, status: "pending" }),
    ));
    fireEvent.click(screen.getByRole("tab", { name: "已处理" }));
    await waitFor(() => expect(mocks.fetchTeacherModerationCases).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "resolved" }),
    ));
  });

  it("case_id 深链自动选中对应工单", async () => {
    render(<TeacherModerationView initialCaseId="42" />);

    await waitFor(() => expect(mocks.fetchTeacherModerationCase).toHaveBeenCalledWith(42));
    expect(await screen.findByText("课程内不当内容")).toBeTruthy();
  });

  it("提交处置需要说明与二次确认，成功后提示并刷新", async () => {
    render(<TeacherModerationView initialCaseId="42" />);
    await screen.findByText("课程内不当内容");

    const submit = screen.getByRole("button", { name: "提交处置" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("处置说明"), {
      target: { value: "课程负责人确认隐藏" },
    });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    expect(screen.getByRole("dialog", { name: "确认提交工单处置" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "确认处置" }));

    await waitFor(() => expect(mocks.resolveTeacherModerationCase).toHaveBeenCalledWith(42, {
      decision: "hide",
      manager_feedback: "课程负责人确认隐藏",
    }));
    expect(await screen.findByText("工单处置完成")).toBeTruthy();
  });
});
