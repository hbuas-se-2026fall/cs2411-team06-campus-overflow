import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchCourses: vi.fn(),
  fetchMaterialStats: vi.fn(),
}));

vi.mock("@/api/courses", () => ({
  fetchCourses: mocks.fetchCourses,
  fetchCourseDetail: vi.fn(),
}));

vi.mock("@/api/materials", () => ({
  fetchMaterialStats: mocks.fetchMaterialStats,
}));

import { LearningContextPicker, type LearningContext } from "./LearningContextPicker";

/** 受控组件必须由外部状态驱动，测试用外壳模拟真实调用方（聊天视图）。 */
function Harness({
  onChange,
  canReport = true,
}: {
  onChange?: (value: LearningContext) => void;
  canReport?: boolean;
}) {
  const [value, setValue] = useState<LearningContext>({});
  return (
    <LearningContextPicker
      value={value}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
      disabled={false}
      canReport={canReport}
    />
  );
}

beforeEach(() => {
  mocks.fetchCourses.mockReset().mockResolvedValue({
    items: [
      { id: 2, name: "数据结构", code: "CS201", teacher_name: "teacher01" },
      { id: 3, name: "操作系统", code: "CS301", teacher_name: "teacher02" },
    ],
    total: 2,
    page: 1,
    page_size: 50,
  });
  mocks.fetchMaterialStats.mockReset().mockResolvedValue({
    course_id: 2,
    material_count: 2,
    chunk_count: 37,
    indexed_count: 2,
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ data: [{ id: 9, name: "树" }] }),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LearningContextPicker", () => {
  it("课程选择常驻可见，选择课程后显示知识库概况并读取可信标签", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    // 不再需要先点开折叠按钮：课程选项就绪后选择器直接可用
    await screen.findByRole("option", { name: /数据结构/ });
    expect(mocks.fetchCourses).toHaveBeenCalledWith({
      page: 1,
      page_size: 50,
      keyword: undefined,
    });

    fireEvent.change(screen.getByLabelText("当前学习课程"), { target: { value: "2" } });

    expect(onChange).toHaveBeenCalledWith({ course_id: 2, trusted_tag_ids: [] });
    expect(await screen.findByText(/教材 2 篇 · 切片 37 段/)).toBeTruthy();
    expect(await screen.findByRole("checkbox", { name: "树" })).toBeTruthy();
    expect(mocks.fetchMaterialStats).toHaveBeenCalledWith(2);
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        "/api/agent/agent/courses/2/trusted-tags",
        { cache: "no-store" },
      ),
    );
  });

  it("课程没有教材时提示教师上传后生效", async () => {
    mocks.fetchMaterialStats.mockResolvedValue({
      course_id: 2, material_count: 0, chunk_count: 0, indexed_count: 0,
    });
    render(<Harness canReport={false} />);

    await screen.findByRole("option", { name: /数据结构/ });
    fireEvent.change(screen.getByLabelText("当前学习课程"), { target: { value: "2" } });

    expect(await screen.findByText(/该课程还没有教材/)).toBeTruthy();
  });

  it("没有反馈权限时只设置课程，不请求可信标签", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} canReport={false} />);

    await screen.findByRole("option", { name: /数据结构/ });
    fireEvent.change(screen.getByLabelText("当前学习课程"), { target: { value: "2" } });

    expect(onChange).toHaveBeenCalledWith({ course_id: 2, trusted_tag_ids: [] });
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
