# D3：CampusOverflow AI 产品待办列表（Product Backlog）与追踪矩阵

<div class="verdict-banner">
  <strong>敏捷执行总览：</strong>团队在 4 个迭代阶段（<code>2026-09-02</code> 至 <code>2026-12-15</code>）内持续交付，远端主干 <code>origin/main</code>（<code>932745e</code>，已合入 PR #27 并推送 <code>v1.0-final</code> 标签）累计 <strong>726 次总提交 / 634 次非合并提交</strong>（56 个合并 PR），开放范围燃尽记录完成 <strong>114 / 126 项任务</strong>；课程任务书全部 Must 必做故事 100% 验收关闭，自主拓展 Should 故事核心管线落地并按安全开关可控演进。
</div>

## 一、Definition of Done（完成标准 DoD）

每条用户故事标记为“已完成”前，必须同时满足以下 5 项核验门禁：

1. **规格与契约对齐**：涉及接口、数据表或权限边界变更时，先更新 `specs/` 或 `docs/decisions/`（ADR），前后端字段与错误码口径一致；
2. **代码与分层合规**：后端通过 `uv run --no-sync ruff check .` 与 `uv run --no-sync lint-imports`（5 条架构契约零违例），前端通过 `eslint` 与 `check:rules`（4 条机械规则），Agent 通过 `eslint` 与 `tsc --noEmit`；
3. **自动化测试覆盖**：新增逻辑附带单元/集成测试，CI 三路流水线全绿（当前总计 2,636 项自动化用例 + 217 项验收全部通过）；
4. **代码评审合入**：通过 GitHub Pull Request 经同伴 Code Review 后合入主干，禁止直接推送 `main`；
5. **真实环境验证**：涉及数据库迁移或公网部署的功能，经 `alembic heads` 单头验证与三端口环境实测。

---

## 二、产品待办列表与需求追踪矩阵（Epic → Story → 模块 → 证据）

<p class="table-caption">表 1　Product Backlog（MoSCoW 优先级与交付追踪矩阵；故事点按任务复杂度复盘估算，以 PR/CI 为准）</p>

| 编号 | 所属 Epic | 用户故事（简述） | 优先级 | 估算故事点 | 所属模块 | 完成状态 | 交付与验收证据 |
| :---: | --- | --- | :---: | :---: | --- | :---: | --- |
| US-01 | 问答社区 | 学生按课程与 1–5 标签发布含代码块问题（XSS 清洗） | Must | 8 | `qa` / 前端 | 已完成 | `bleach` 清洗 + 问答 `pytest` + 验收 API |
| US-02 | 问答社区 | 提问者采纳最佳回答（含 AI 参考回答），联动声望与通知 | Must | 8 | `qa` / `interaction` | 已完成 | 单事务 `db.commit()` + 403 越权用例 |
| US-03 | 社区互动 | 课程成员对问题/回答幂等投票（同值取消、异值改票） | Must | 5 | `interaction` | 已完成 | `question_votes`/`answer_votes` 唯一约束 |
| US-04 | 检索发现 | 按关键字、课程、官方/课程标签筛选问题并查看声望榜 | Must | 5 | `discovery` / `courses` | 已完成 | `/api/search` + `t26` 组合索引 |
| US-05 | 身份与安全 | 注册登录、RBAC 隔离、封禁立即下线与防爆破锁定 | Must | 13 | `identity` | 已完成 | `token_version` 读库 + 真实 MySQL 第 4/5 次测试 |
| US-06 | 多端与架构 | 同浏览器三端口隔离登录、服务端 Layout 验签与 10s 缓存 | Should | 8 | 前端 BFF | 已完成 | `co_token_<port>` + `server-auth.test.ts` + PR #20 |
| US-07 | 教学与助教 | 课程资料切分、知识树、教学周报与课程级研究生助教审核 | Should | 13 | `courses` / 前端 | 已完成 | `course_assistants`（ADR-019）+ 跨课 403 拦截 |
| US-08 | AI 治理审批 | AI 巡检冻结目标版本建工单、管理员审批复核与五轮闭环 | Should | 13 | `governance` / Agent | 已完成 | 工具双重鉴权 + `governance_execution_jobs` |
| US-09 | AI 性能与 RAG | 编排执行池（3 治理槽 + 5 问答槽）、计划并发、SSE 进度流与混合 RAG | Should | 13 | Agent | 管线完成 | 计划并发 P95 -74.7%、PR #26 SSE 进度流；RAG 默认关闭待实测 |
| US-10 | 4C4G 运维 | 构建运行分离、动态连接池探测、Nginx 限流与公网三端口部署 | Should | 8 | `deploy` / `core` | 已完成 | `106.54.208.203:3000/3010/3020` 在线运行 |

---

## 三、燃尽趋势与速度变化分析

<div class="figure-block">
  <img src="./交付/D3-agile/burndown/burndown.png" alt="图 1 项目开放范围燃尽图" style="max-width: 86%;"/>
  <p class="figure-caption">图 1　CampusOverflow AI 迭代燃尽图（数据源：workplace/wiki/项目燃尽.md）</p>
</div>

<div class="callout-box">
  <strong>燃尽曲线走势分析（为何总任务数随迭代上升）：</strong><br/>
  ① <strong>9 月（Sprint 1，59 非合并提交）</strong>：聚焦课程基线与后端 4.5 层骨架，任务范围稳定在 20 项左右；<br/>
  ② <strong>10 月（Sprint 2，268 非合并提交）</strong>：启动三端页面与 Agent 受控主干联调，团队拆解细化出三端页面、BFF 与五轮审批任务，灰线（总任务）与绿线（累计完成）同步陡升；<br/>
  ③ <strong>11–12 月（Sprint 3–4，307 非合并提交）</strong>：全面质量审计与安全复审补入课程级助教收口、边缘验签、封禁申诉（PR #23）、AI 回答 SSE 进度流与幂等审批（PR #26）及全员对照归档（PR #27），已打标 <code>v1.0-final</code>。
</div>

<div class="figure-block">
  <img src="./交付/diagrams/d5_module_commits.png" alt="图 2 三端子系统提交分布" style="max-width: 82%;"/>
  <p class="figure-caption">图 2　origin/main 四个 Sprint 内规格文档（245）、前端（190）、业务后端（181）、Agent（127）与部署 CI（41）均衡推进统计</p>
</div>
