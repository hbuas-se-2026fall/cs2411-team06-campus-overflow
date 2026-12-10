// 课程教材知识库 API：导入 / 列表 / 切片预览 / 重建 / 删除
// 全部走同源 BFF（/api/backend/api/**）；上传用 multipart，由 BFF 二进制透传。
import { apiFetch, apiFetchWithMessage, buildQuery } from "./client";
import type {
  CourseMaterialChunkPage,
  CourseMaterialList,
  CourseMaterialStats,
  MaterialImportResult,
} from "@/shared/types/materials";

export function fetchMaterials(courseId: number) {
  return apiFetch<CourseMaterialList>(`/courses/${courseId}/materials`);
}

export function fetchMaterialStats(courseId: number) {
  return apiFetch<CourseMaterialStats>(`/courses/${courseId}/materials/stats`);
}

export function fetchMaterialChunks(
  courseId: number,
  materialId: number,
  params: { offset?: number; limit?: number } = {},
) {
  return apiFetch<CourseMaterialChunkPage>(
    `/courses/${courseId}/materials/${materialId}/chunks${buildQuery(params)}`,
  );
}

/** 上传教材：title 为空时后端用文件名去扩展名充当教材名 */
export function uploadMaterial(courseId: number, file: File, title?: string) {
  const form = new FormData();
  form.append("file", file);
  if (title && title.trim()) form.append("title", title.trim());
  return apiFetchWithMessage<MaterialImportResult>(`/courses/${courseId}/materials`, {
    method: "POST",
    body: form,
  });
}

export function rebuildMaterial(courseId: number, materialId: number) {
  return apiFetchWithMessage<MaterialImportResult>(
    `/courses/${courseId}/materials/${materialId}/rebuild`,
    { method: "POST" },
  );
}

export function deleteMaterial(courseId: number, materialId: number) {
  return apiFetchWithMessage<CourseMaterialStats>(
    `/courses/${courseId}/materials/${materialId}`,
    { method: "DELETE" },
  );
}
