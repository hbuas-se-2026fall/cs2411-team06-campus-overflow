# 教材知识库出入参 schema（D-2：repository 出参一律 schema，service 不接触 ORM）
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MaterialChunkResponse(BaseModel):
    """教材切片：seq 决定顺序与书签，heading_path 用于溯源。"""

    id: int
    seq: int
    heading_path: str
    content: str
    char_count: int
    bookmark: str

    model_config = ConfigDict(from_attributes=True)


class MaterialResponse(BaseModel):
    id: int
    course_id: int
    title: str
    filename: str
    mime: str
    suffix: str
    size_bytes: int
    char_count: int
    chunk_count: int
    tag_id: int | None
    catalog_prefix: str
    # ready（已切分未建卡）/ indexed（已写入知识目录）/ failed（解析失败）
    status: str
    error_message: str | None
    uploaded_by: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MaterialStatsResponse(BaseModel):
    """课程知识库概况：教学助手课程条与教师端概览共用。"""

    course_id: int
    material_count: int
    chunk_count: int
    indexed_count: int


class MaterialListResponse(BaseModel):
    items: list[MaterialResponse]
    total: int
    stats: MaterialStatsResponse


class MaterialChunkPage(BaseModel):
    items: list[MaterialChunkResponse]
    total: int
    offset: int
    limit: int


class MaterialCatalogReport(BaseModel):
    """建卡结果：written=0 且 root 为空表示未配置知识目录（仅切分未建卡）。"""

    root: str
    written: int
    removed: int = 0


class MaterialImportResponse(BaseModel):
    material: MaterialResponse
    chunks: list[MaterialChunkResponse]
    stats: MaterialStatsResponse
    catalog: MaterialCatalogReport
    warnings: list[str] = []
