from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core.permissions import CurrentUser, require_roles
from app.core.response import ok
from app.modules.governance import service_roles
from app.modules.governance.router_internal import AgentActor, DbSession, ServiceAuth
from app.modules.governance.schemas_roles import ClassChangeCreate

router = APIRouter(tags=["教师确认班级变更"])


@router.post("/internal/agent/user/class-changes")
def propose(req: ClassChangeCreate, trace: ServiceAuth, user: AgentActor, db: DbSession) -> dict:
    return ok(service_roles.propose(db, user.id, str(req.request_id), req.course_id,
                                    req.student_ids, req.action, trace))


@router.get("/internal/agent/user/class-changes/{request_id}")
def read(request_id: UUID, _service: ServiceAuth, user: AgentActor, db: DbSession) -> dict:
    return ok(service_roles.operate(db, user.id, str(request_id), "read"))


@router.get("/api/class-changes/{request_id}")
def preview(request_id: UUID, user: CurrentUser, db: DbSession) -> dict:
    return ok(service_roles.operate(db, user.id, str(request_id), "read"))


@router.get("/api/class-changes")
def list_changes(
    db: DbSession,
    user=Depends(require_roles("teacher", "admin")),
    status: str | None = Query(None, max_length=20),
) -> dict:
    items = service_roles.list_class_changes(db, user.id, user.role, status)
    return ok({"items": [item.model_dump(mode="json") for item in items]})


@router.post("/api/class-changes/{request_id}/{operation}")
def confirm(
    request_id: UUID, operation: Literal["confirm", "cancel"], user: CurrentUser, db: DbSession,
) -> dict:
    return ok(service_roles.operate(db, user.id, str(request_id), operation))
