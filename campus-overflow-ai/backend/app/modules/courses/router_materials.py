# 教材知识库路由：上传、列表、切片预览、重建与删除
# 分层基线 D-2/D-9：本层不 import models、不触碰 ORM；当前用户一律 UserPrincipal。
# 权限在 service 判：导入/删除限负责教师与管理员；列表与切片对课程成员、助教可读。
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.permissions import get_current_user
from app.core.response import ok
from app.db.session import get_db
from app.modules.courses import materials_service

materials_router = APIRouter(
    prefix="/api/courses/{course_id}/materials", tags=["课程教材知识库"]
)


@materials_router.get("/stats")
def material_stats(
    course_id: int, user=Depends(get_current_user), db: Session = Depends(get_db),
) -> dict:
    """课程知识库概况：教材数 / 切片数 / 已建卡数（教学助手课程条与教师端共用）。"""
    stats = materials_service.knowledge_stats(db, user.role, user.id, course_id)
    return ok(stats.model_dump())


@materials_router.get("")
def list_materials(
    course_id: int, user=Depends(get_current_user), db: Session = Depends(get_db),
) -> dict:
    result = materials_service.list_materials(db, user.role, user.id, course_id)
    return ok(result.model_dump())


@materials_router.post("")
async def upload_material(
    course_id: int,
    file: UploadFile = File(...),
    title: str | None = Form(None),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """导入教材：解析 → 切分 → 生成卡片。同一内容重复上传返回既有记录。

    前端以 multipart/form-data 提交，filename 决定解析分支，title 可覆盖教材名。
    """
    data = await file.read()
    result = materials_service.import_material(
        db,
        role=user.role,
        user_id=user.id,
        course_id=course_id,
        filename=file.filename or "",
        mime=file.content_type or "",
        data=data,
        title=title,
    )
    message = "教材已导入并完成切分"
    if result.catalog.written > 0:
        message = f"教材已导入，生成 {result.catalog.written} 张知识卡片"
    elif result.warnings:
        message = result.warnings[0]
    return ok(result.model_dump(), message)


@materials_router.get("/{material_id}/chunks")
def list_material_chunks(
    course_id: int,
    material_id: int,
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=200),
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    page = materials_service.list_chunks(
        db, user.role, user.id, course_id, material_id, offset, limit,
    )
    return ok(page.model_dump())


@materials_router.post("/{material_id}/rebuild")
def rebuild_material(
    course_id: int,
    material_id: int,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """按落盘原件重建切片与卡片：切分策略调整或目录漂移时使用。"""
    result = materials_service.rebuild_material(
        db, role=user.role, user_id=user.id, course_id=course_id, material_id=material_id,
    )
    return ok(result.model_dump(), f"已重建 {result.material.chunk_count} 个片段")


@materials_router.delete("/{material_id}")
def delete_material(
    course_id: int,
    material_id: int,
    user=Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stats = materials_service.delete_material(
        db, role=user.role, user_id=user.id, course_id=course_id, material_id=material_id,
    )
    return ok(stats.model_dump(), "教材已删除，相应知识卡片同步下架")
