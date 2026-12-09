# 安全 P0 复核修复（2026-12-09）

## 设计依据

- `.trae/rules/coding-style.md`：内部接口鉴权、trace id、错误处理、测试分层；开发期只跑相关冒烟。
- `.trae/rules/conventions.md`：服务边界、`specs/status.md` 为唯一进度源、审查记录只写证据与遗留。
- `docs/审查记录/生产门禁与BFF前缀白名单/README.md`：生产密钥门禁与部署注入的既有约定。
- 复审意见 6 项：部署 token 接线、token_version 跨 worker、maintenance 容量、后台租约传播、
  登录计数原子性与 IP 头信任、LF/行尾空白。

## 验证记录

| 项目 | 命令/方式 | 结果 |
| --- | --- | --- |
| 后端冒烟 | `uv run --no-sync pytest tests/test_config_prod_guard.py tests/test_p0_token_revocation.py tests/test_p0_login_throttle.py tests/test_p0_lease_fencing.py tests/test_agent_slot_leases.py -q` | 通过 |
| 后端 lint/分层 | `uv run --no-sync ruff check app tests`；`uv run --no-sync lint-imports` | 通过 |
| Agent 相关测试 | `npm test -- --run tests/{governance-executor,nightly-consolidation,weekly-report-scheduler,moderation-patrol,patrol-full-scan,approved-actions}.test.ts` | 6 文件 57 项通过 |
| Agent lint/类型 | `npm run lint`；`npx tsc --noEmit` | 通过 |
| 行尾空白 | `git add --renormalize .` 后 `git diff --cached --check` | 0 处；索引内 CRLF 文件 0 |
| 真实 MySQL 并发 | `BACKEND_TEST_MYSQL_URL=... pytest tests/test_p0_login_throttle_mysql.py` | 并发计数与第 4/5 次锁定边界（默认跳过） |
| 后台租约续租 | `npm test -- --run tests/background-lease.test.ts` | 半 TTL 续租、失败中止、释放停止续租（跨 TTL 用例） |

## 决策说明

- **生产读写 token 强校验**：生产态（`debug=false`）必须同时配置 `BACKEND_AGENT_READ_TOKEN`
  与 `BACKEND_AGENT_WRITE_TOKEN`，且互不相同、不同于 `BACKEND_AGENT_SERVICE_TOKEN`；
  取消"两者都为空则回退"的宽松分支，避免漏配后静默降级。
- **token_version 不缓存**：`get_current_user` / `get_current_user_fresh` 每次从数据库读取
  用户状态与版本；`principal_cache` 不再参与鉴权。跨 worker 回归测试先用旧主体填充缓存，
  再由独立 Session 递增版本，请求仍返回 401。
- **maintenance 容量**：服务端 `agent_lease_capacity_maintenance` 默认改为 1；开启租约强制时
  生产门禁要求 `qa`、`maintenance` 至少为 1，治理执行器/工作流开启时 `governance` 至少为 1。
- **后台租约**：周报（maintenance）、巡检（governance）、夜间整理（maintenance）、治理执行器
  （governance，每轮 tick 申请/释放）、全量扫描执行器（governance）均在写入前申请槽位租约；
  容量已满时跳过本轮，不发无租约写请求。`job_id` 带实例标识，避免不同实例互相顶替租约。
- **登录计数**：改为条件 `UPDATE` 完成窗口重置与递增；阈值锁定拆成第二条 `UPDATE`，
  只读取已落库的新计数。原因：MySQL 同一语句内赋值从左到右生效，旧写法会按
  `failures + 1` 再判一次，5 次阈值下第 4 次就锁定；拆分后 MySQL/SQLite 行为一致。
- **后台租约续租**：后台租约按 TTL 的一半周期调用 `renew()`；续租返回 false 或抛错时
  中止 `AbortSignal`、停止续租并记录 `background_lease_lost`。周报/巡检/夜间整理/执行器
  将信号传入内部客户端，续租失败后停止后续写入；`release()` 同时停止续租。
- **IP 头信任**：新增 `BACKEND_TRUSTED_PROXY_IPS`；只有直连对端命中可信代理时才解析
  `X-Forwarded-For`，并从右向左取第一个非可信地址；未配置时使用直连对端，伪造头不参与计数。
- **行尾**：`.gitattributes` 增加 `* text=auto eol=lf`，对已提交的 CRLF 文件执行 renormalize，
  仓库索引统一为 LF。

## 遗留与限制

- 真实 MySQL 并发计数测试默认跳过，需在目标库设置 `BACKEND_TEST_MYSQL_URL` 后执行一次。
- 工作流（WF）路径在租约强制模式下按路径豁免，WF 分期接线时需补租约传播。
- 管理员手动离线整理（`/internal/agent/patrol/notes`）按路径豁免槽位租约，由管理员身份与
  后台整理互斥保护；定时整理仍携带 maintenance 租约。
