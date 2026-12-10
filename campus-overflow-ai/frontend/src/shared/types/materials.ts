// 教材知识库类型：与后端 materials_schemas 一一对应（蛇形键直传，不做驼峰转换）
export interface CourseMaterialItem {
  id: number;
  course_id: number;
  title: string;
  filename: string;
  mime: string;
  suffix: string;
  size_bytes: number;
  char_count: number;
  chunk_count: number;
  tag_id: number | null;
  catalog_prefix: string;
  /** ready（已切分未建卡）/ indexed（已写入知识目录）/ failed（解析失败） */
  status: string;
  error_message: string | null;
  uploaded_by: number;
  created_at: string;
  updated_at: string;
}

export interface CourseMaterialChunk {
  id: number;
  seq: number;
  heading_path: string;
  content: string;
  char_count: number;
  bookmark: string;
}

export interface CourseMaterialStats {
  course_id: number;
  material_count: number;
  chunk_count: number;
  indexed_count: number;
}

export interface CourseMaterialList {
  items: CourseMaterialItem[];
  total: number;
  stats: CourseMaterialStats;
}

export interface CourseMaterialChunkPage {
  items: CourseMaterialChunk[];
  total: number;
  offset: number;
  limit: number;
}

export interface MaterialCatalogReport {
  root: string;
  written: number;
  removed?: number;
}

export interface MaterialImportResult {
  material: CourseMaterialItem;
  chunks: CourseMaterialChunk[];
  stats: CourseMaterialStats;
  catalog: MaterialCatalogReport;
  warnings: string[];
}
