import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createQuestion: vi.fn(),
  bindQuestionTags: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/api/questions", () => ({
  createQuestion: mocks.createQuestion,
  bindQuestionTags: mocks.bindQuestionTags,
}));

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { me: { id: number } }) => unknown) =>
    selector({ me: { id: 1 } }),
}));

vi.mock("@/features/agent-assist/SimilarQuestionsCard", () => ({
  SimilarQuestionsCard: () => null,
}));

vi.mock("@/features/questions/QuestionForm", () => ({
  QuestionForm: ({
    onSubmit,
    onSuccess,
  }: {
    onSubmit: (values: {
      title: string;
      body: string;
      course_id: number;
      tag_ids: Array<number | string>;
    }) => Promise<{ id: number; tagBindFailed?: boolean }>;
    onSuccess?: (result: { id: number; tagBindFailed?: boolean }) => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        void onSubmit({
          title: "红黑树删除为什么要分四种情况？",
          body: "正文",
          course_id: 1,
          tag_ids: ["新标签"],
        }).then((result) => onSuccess?.(result));
      }}
    >
      提交问题
    </button>
  ),
}));

import { NewQuestionPanel } from "./NewQuestionPanel";

beforeEach(() => {
  mocks.push.mockReset();
  mocks.createQuestion.mockReset().mockResolvedValue({ id: 42 });
  mocks.bindQuestionTags.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

describe("NewQuestionPanel 标签绑定失败提示", () => {
  it("新标签绑定成功后进入问题详情", async () => {
    render(<NewQuestionPanel initialCourseId={1} />);
    fireEvent.click(screen.getByRole("button", { name: "提交问题" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/questions/42"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("新标签绑定失败时留在本页展示提示，并可手动进入详情", async () => {
    mocks.bindQuestionTags.mockRejectedValue(new Error("bind failed"));
    render(<NewQuestionPanel initialCourseId={1} />);
    fireEvent.click(screen.getByRole("button", { name: "提交问题" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(/部分新标签未能保存/)).toBeTruthy();
    expect(mocks.push).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "查看问题详情" }));
    expect(mocks.push).toHaveBeenCalledWith("/questions/42");
  });
});
