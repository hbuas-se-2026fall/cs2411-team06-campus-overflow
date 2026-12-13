# 三服务生产部署

本目录提供 Nginx + frontend + agent + backend + MySQL 的生产形态。Agent 的 Workflow PostgreSQL
仍按 Agent README 作为独立可选依赖，不在默认 Compose 中隐式创建。

## 首次部署

```sh
cd campus-overflow-ai/deploy
cp .env.prod.example .env
# 修改所有 replace-with-*；AI 问答需填写 OPENAI_API_KEY，再执行：
cd ..
docker compose --env-file deploy/.env -f deploy/docker-compose.prod.yml up -d --build
```

公网只映射 Nginx。backend、agent、MySQL 不直接暴露端口；`/internal/agent/**` 由 Nginx 返回 404。

后端通过 Compose 内部地址 `http://agent:8787` 调用 Agent；该地址由
`BACKEND_AGENT_BASE_URL` 注入，不依赖容器自身的回环地址。

教材原件保存在 `materials-data` 卷，教材知识卡片保存在 `knowledge-data` 卷；后端负责写入，
Agent 只读挂载后者。两个卷需要与 MySQL 一起备份和恢复，现有数据库备份脚本不包含这些文件。
已有知识目录的部署需先将原目录内容迁入 `knowledge-data`；重新创建容器不会删除命名卷，
但删除卷会丢失相应内容。教材检索还需按 Agent 配置启用 RAG 并配置可用的检索服务。

## 安全接线（P0 复核）

生产态 `backend` 启动时会强制校验以下配置，缺失或使用默认值将直接启动失败：

- `AGENT_READ_TOKEN` / `AGENT_WRITE_TOKEN`：两把独立内部凭证，各至少 32 字节，且不同于
  `AGENT_SERVICE_TOKEN`；Compose 已把 `BACKEND_AGENT_READ_TOKEN`、`BACKEND_AGENT_WRITE_TOKEN`
  注入 backend，Agent 侧分别读取 `AGENT_READ_TOKEN`、`AGENT_WRITE_TOKEN`。
- `AGENT_LEASE_REQUIRED=true`：后台写请求必须携带槽位租约，防止过期/被接管的 worker
  去掉租约头继续写入。
- `AGENT_LEASE_CAPACITY_*`：服务端唯一容量事实源，必须与 Agent 的
  `AGENT_GLOBAL_*_LIMIT` 一致；开启租约强制时 `qa` 与 `maintenance` 必须至少为 1。
- `TRUSTED_PROXY_IPS`：登录 IP 限流只采信来自这些 IP/CIDR 的 `X-Forwarded-For`；
  未配置时使用直连对端地址。开启 `LOGIN_IP_THROTTLE_ENABLED` 前必须先填可信反代。

后台任务（周报、巡检、夜间整理、全量扫描、治理执行器）会在执行前申请对应槽位租约，
容量已满时跳过本轮而不是无租约写入。真实 MySQL 并发计数测试需显式提供连接串：

```sh
BACKEND_TEST_MYSQL_URL="mysql+pymysql://root:密码@127.0.0.1:3306/campus_overflow_test" \
  uv run --no-sync pytest tests/test_p0_login_throttle_mysql.py
```

## 迁移、备份与恢复

```sh
sh deploy/scripts/migrate.sh
sh deploy/scripts/backup.sh
CONFIRM_RESTORE=YES sh deploy/scripts/restore.sh deploy/backups/campus-overflow-YYYYmmdd-HHMMSS.sql.gz
```

备份先写同目录临时转储文件，确认 `mysqldump` 完成标记和 `gzip -t` 完整性后再原子发布；
恢复会先校验 gzip 完整性和解压结果，确认无误后才连接 MySQL。备份默认写入
`deploy/backups/`，该目录不得提交 Git。恢复默认拒绝执行，必须显式确认。

失败场景验证：

```sh
sh deploy/tests/test_backup_restore.sh
```

## HTTPS

默认配置只监听 HTTP，便于首次启动和健康检查。生产必须按 `nginx/README.md` 使用已备案域名、
有效证书和 HTTPS 配置。证书/私钥不得提交仓库。

## 真实环境验收边界

本地 Compose 配置和镜像构建只证明部署件结构正确。真实 MySQL 迁移/恢复、模型、SSE、
外部 MCP、多实例容量、云安全组和证书仍需在目标服务器执行后才能标记验收完成。

目标环境升级、应用回滚、数据库恢复和失败矩阵见
[T-24F 部署升级、回滚与恢复清单](../../docs/审查记录/验收整改/T-24F-部署升级回滚恢复清单.md)。
