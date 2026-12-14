// 教师端教材知识库工作台：空态、上传回填、切片预览、删除确认。
import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchMaterials: vi.fn(),
  fetchMaterialChunks: vi.fn(),
  uploadMaterial: vi.fn(),
  rebuildMaterial: vi.fn(),
  deleteMaterial: vi.fn(),
}));

vi.mock("@/api/materials", () => ({
  fetchMaterials: mocks.fetchMaterials,
  fetchMaterialChunks: mocks.fetchMaterialChunks,
  uploadMaterial: mocks.uploadMaterial,
  rebuildMaterial: mocks.rebuildMaterial,
  deleteMaterial: mocks.deleteMaterial,
}));

import { MaterialsView } from "./MaterialsView";

const MATERIAL = {
  id: 11,
  course_id: 7,
  title: "数据结构",
  filename: "数据结构.md",
  mime: "text/markdown",
  suffix: ".md",
  size_bytes: 2048,
  char_count: 3600,
  chunk_count: 5,
  tag_id: 21,
  catalog_prefix: "cs101-m11",
  status: "indexed",
  error_message: null,
  uploaded_by: 3,
  created_at: "2026-12-09T02:00:00Z",
  updated_at: "2026-12-09T02:00:00Z",
};

const STATS = { course_id: 7, material_count: 1, chunk_count: 5, indexed_count: 1 };

beforeEach(() => {
  mocks.fetchMaterials.mockReset().mockResolvedValue({
    items: [MATERIAL], total: 1, stats: STATS,
  });
  mocks.fetchMaterialChunks.mockReset().mockResolvedValue({
    items: [
      {
        id: 1, seq: 1, heading_path: "第1章 绪论",
        content: "数据结构研究数据的逻辑结构与存储结构。",
        char_count: 22, bookmark: "c-11-001",
      },
    ],
    total: 1,
    offset: 0,
    limit: 20,
  });
  mocks.uploadMaterial.mockReset();
  mocks.rebuildMaterial.mockReset();
  mocks.deleteMaterial.mockReset().mockResolvedValue({
    data: { course_id: 7, material_count: 0, chunk_count: 0, indexed_count: 0 },
    message: "教材已删除，相应知识卡片同步下架",
  });
});

afterEach(() => cleanup());

describe("MaterialsView", () => {
  it("空态提示先上传教材，上传成功后提示并刷新列表", async () => {
    mocks.fetchMaterials.mockResolvedValue({
      items: [],
      total: 0,
      stats: { course_id: 7, material_count: 0, chunk_count: 0, indexed_count: 0 },
    });
    mocks.uploadMaterial.mockResolvedValue({
      data: {
        material: MATERIAL, chunks: [], stats: STATS,
        catalog: { root: "/root/co-data/knowledge", written: 5 }, warnings: [],
      },
      message: "教材已导入，生成 5 张知识卡片",
    });

    render(<MaterialsView courseId={7} />);

    expect(await screen.findByText(/还没有教材/)).toBeTruthy();

    const file = new File(["# 数据结构\n正文"], "数据结构.md", { type: "text/markdown" });
    fireEvent.change(screen.getByLabelText("选择教材文件"), { target: { files: [file] } });

    await waitFor(() => expect(mocks.uploadMaterial).toHaveBeenCalledTimes(1));
    expect(mocks.uploadMaterial.mock.calls[0]?.[0]).toBe(7);
    expect(await screen.findByText("教材已导入，生成 5 张知识卡片")).toBeTruthy();
  });

  it("列出教材并统计切片数，展开可看切片预览", async () => {
    render(<MaterialsView courseId={7} />);

    expect(await screen.findByText("数据结构")).toBeTruthy();
    expect(screen.getByText(/教材 1 篇 · 切片 5 段/)).toBeTruthy();
    expect(screen.getByText("已建卡")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "查看切片" }));

    expect(await screen.findByText(/第1章 绪论/)).toBeTruthy();
    expect(mocks.fetchMaterialChunks).toHaveBeenCalledWith(7, 11, { limit: 20 });
  });

  it("删除需二次确认后调用接口", async () => {
    render(<MaterialsView courseId={7} />);

    await screen.findByText("数据结构");
    fireEvent.click(screen.getByRole("button", { name: "删除" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("删除这份教材？")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "删除" }));

    await waitFor(() => expect(mocks.deleteMaterial).toHaveBeenCalledWith(7, 11));
  });

  it("超过大小上限的文件直接拒绝，不发请求", async () => {
    render(<MaterialsView courseId={7} />);
    await screen.findByText("数据结构");

    const big = new File([new Uint8Array(9 * 1024 * 1024)], "big.md");
    fireEvent.change(screen.getByLabelText("选择教材文件"), { target: { files: [big] } });

    expect(await screen.findByText(/单个文件不超过 8 MB/)).toBeTruthy();
    expect(mocks.uploadMaterial).not.toHaveBeenCalled();
  });
});
