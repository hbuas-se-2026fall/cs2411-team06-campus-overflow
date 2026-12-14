"""identity 模块 Pydantic Schema：请求入参与响应出参。"""
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

# ---------- 请求 Schema ----------

class UserRegisterRequest(BaseModel):
    """注册请求：用户名、邮箱、密码。"""
    username: str = Field(..., min_length=3, max_length=50, description="用户名，3-50字符")
    email: EmailStr = Field(..., max_length=100, description="邮箱")
    password: str = Field(..., min_length=6, max_length=100, description="密码，至少6位")


class UserLoginRequest(BaseModel):
    """登录请求：支持用户名或邮箱登录。"""
    account: str = Field(..., description="用户名或邮箱")
    password: str = Field(..., description="密码")


class UserUpdateRequest(BaseModel):
    """更新个人资料：可选字段。"""
    username: str | None = Field(None, min_length=3, max_length=50, description="用户名，3-50字符")
    bio: str | None = Field(None, max_length=500, description="个人简介")
    avatar_url: str | None = Field(None, max_length=255, description="头像URL")


class AdminUserBanRequest(BaseModel):
    """管理员封禁用户请求。"""
    reason: str = Field(..., max_length=200, description="封禁原因")
    duration_days: int | None = Field(
        None, ge=1, le=30, description="限时封禁天数；为空表示永久封禁",
    )


# ---------- 响应 Schema ----------

class UserPublicResponse(BaseModel):
    """用户公开信息：任何人可查看，不含邮箱等隐私字段。"""
    id: int
    username: str
    role: str
    status: str
    reputation_score: int
    bio: str | None = None
    avatar_url: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class UserResponse(BaseModel):
    """用户完整信息：本人或管理员可见，包含邮箱。"""
    id: int
    username: str
    email: str
    role: str
    status: str
    ban_reason: str | None = None
    # 限时封禁到期时间（T-15-D；NULL=永久或未封禁，前端"封禁至"展示用）
    banned_until: datetime | None = None
    # 身份类型（学生端接口文档 §1）；助教能力按课程授予，见 courses/assistant-applications/mine
    identity_type: str
    reputation_score: int
    bio: str | None = None
    avatar_url: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AppealIdentityResponse(BaseModel):
    """申诉入口专用身份信息：允许封禁用户查看，不含邮箱等无关隐私。"""
    status: str
    ban_reason: str | None = None
    banned_until: datetime | None = None


class LoginResponse(BaseModel):
    """登录成功响应：token + 用户完整信息。"""
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class AppealLoginResponse(BaseModel):
    """封禁账号使用的受限申诉令牌；不得包含普通用户资料。"""
    expires_in: int
    access_token: str
    token_type: str = "bearer"


class ReputationRankItemInternal(BaseModel):
    """内部累计总分榜条目，供跨模块服务组装响应。"""
    user_id: int
    username: str
    score: int


class RecentUserStatusEvent(BaseModel):
    """管理端时间线使用的封禁审计摘要，不包含原因等自由文本。"""

    id: int
    actor_id: int
    target_user_id: int
    action: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UserAuthInternal(UserResponse):
    """内部认证查询模型：在完整信息之上附带密码哈希与令牌版本。

    仅供 repository → service 之间做登录校验与令牌签发使用，禁止作为任何接口出参。
    """
    password_hash: str
    # 令牌版本（审查 P0-3）：登录时写入新签发的 JWT，使其可被服务端吊销
    token_version: int = 0
