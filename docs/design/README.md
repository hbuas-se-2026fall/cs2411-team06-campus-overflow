# CampusOverflow AI 系统设计文档总索引（`docs/design/`）

> 本目录依据《软件工程》课程表 3 仓库目录规范建立，集中索引本项目的 **架构图、ER 图、时序图、前端/后端/Agent 三端设计基线、20 份 ADR 决策记录及接口文档**，便于评委在仓库预审阶段一站式查阅。

---

## 一、核心架构图、ER 图与时序图（`docs/design/diagrams/`）

| 图件名称 | 文件路径 | 说明 |
| --- | --- | --- |
| 三服务总体架构与调用链路图 | [`diagrams/flow_s4_arch.png`](./diagrams/flow_s4_arch.png) / [`../../assets/architecture.svg`](../../assets/architecture.svg) | Next.js 前端 + FastAPI 模块化单体后端 + TypeScript Agent 服务、MySQL 49 表与 PostgreSQL/KB 边界 |
| Next.js BFF 请求与 SSE 时序图 | [`diagrams/flow_s5_bff_seq.png`](./diagrams/flow_s5_bff_seq.png) | 浏览器经端口隔离 Cookie 访问 `/api/backend/*` 与 `/api/agent/*` SSE 透传全链路 |
| 采纳最佳答案全链路与事务图 | [`diagrams/flow_s7_accept.png`](./diagrams/flow_s7_accept.png) / [`diagrams/seq_accept_answer.svg`](./diagrams/seq_accept_answer.svg) | React → BFF → FastAPI Service 锁记录 → Domain 校验 → 单事务提交（含 AI 回答不加声誉规则） |
| 核心业务 ER 与 49 表归属图 | [`diagrams/flow_s8_er.png`](./diagrams/flow_s8_er.png) / [`diagrams/ppt_s8_db_schema.png`](./diagrams/ppt_s8_db_schema.png) | 多对多中间表（`course_members`、`course_assistants`）、联合唯一约束与六大板块 49 张表总览 |
| Agent 槽位调度与治理审批链路图 | [`diagrams/flow_s9_gov_pool.png`](./diagrams/flow_s9_gov_pool.png) / [`diagrams/seq_governance_loop.svg`](./diagrams/seq_governance_loop.svg) | 3 治理槽 + 5 问答槽检查点让位恢复、目标版本冻结与批准后乐观并发重检流程 |
| 混合 RAG 检索与生成全链路图 | [`diagrams/flow_s10_rag.png`](./diagrams/flow_s10_rag.png) | 复合问题拆解 → 并行 Embedding(HNSW)+BM25 → RRF → 去重扩展 → 可选 Rerank → 卡片证据 |
| 用户故事地图 | [`diagrams/user_story_map.svg`](./diagrams/user_story_map.svg) | Epic → Story → Sprint 1–4 映射（Must 100% 闭环 + Should 自主拓展） |
| 前端三端布局与 BFF 交互图 | [`diagrams/frontend-portals-architecture.html`](./diagrams/frontend-portals-architecture.html) | Archify 可交互 HTML（学生 8:4 / 教师无侧栏 / 管理双栏 + 端口 Cookie） |
| 混合 RAG 与信息流交互图 | [`diagrams/rag-orchestration-and-propagation.html`](./diagrams/rag-orchestration-and-propagation.html) | Archify 可交互 HTML（五步检索顺序、失败回退与工具双重鉴权） |
| 学生提问主链路图 | [`diagrams/student-question-flow.html`](./diagrams/student-question-flow.html) | Archify 可交互 HTML（XSS 清洗、标签与状态同步） |
| 内容治理闭环交互图 | [`diagrams/moderation-loop.html`](./diagrams/moderation-loop.html) | Archify 可交互 HTML（五轮审批闭环与租约围栏） |

---

## 二、前端 / 业务后端 / Agent 三端设计文档

| 所属端 | 文档名称 | 相对路径 |
| --- | --- | --- |
| **前端设计** | 前端页面设计与跳转级联（三端布局、守卫、BFF、五态容错） | [`specs/前端页面设计与跳转级联.md`](./specs/前端页面设计与跳转级联.md) |
| **后端设计** | 后端 4.5 层分层架构设计基线（D-1 ~ D-9 铁律与 `import-linter` 契约） | [`specs/后端分层架构设计基线.md`](./specs/后端分层架构设计基线.md) |
| **后端设计** | 后端架构说明（6 业务模块、49 表与治理双环） | [`specs/后端架构说明.md`](./specs/后端架构说明.md) |
| **Agent 设计** | Agent 运行主干、编排执行池、双重鉴权与 RAG 架构说明 | [`../../campus-overflow-ai/agent/README.md`](../../campus-overflow-ai/agent/README.md) / [`../decisions/ADR-002-Agent受控运行主干.md`](../decisions/ADR-002-Agent受控运行主干.md) |
| **总体规格** | 权威需求规格、任务追踪与状态基线 | [`../../specs/status.md`](../../specs/status.md) / [`../../specs/tasks.md`](../../specs/tasks.md) |

---

## 三、接口文档（195 条 OpenAPI 路由）

- **全站接口契约文档**：[`specs/接口文档.md`](./specs/接口文档.md)
- **前后端接口对照表**：[`specs/前端后端接口对照表.md`](./specs/前端后端接口对照表.md)

---

## 四、架构决策记录（ADR-001 ~ ADR-020）

完整决策库位于 [`../decisions/`](../decisions/README.md)，以下为全部 20 份 ADR 索引：

| 编号 | 决策主题 | 链接 |
| :---: | --- | --- |
| ADR-001 | 阶段范围与分期 | [`ADR-001-阶段范围与分期.md`](../decisions/ADR-001-阶段范围与分期.md) |
| ADR-002 | Agent 受控运行主干 | [`ADR-002-Agent受控运行主干.md`](../decisions/ADR-002-Agent受控运行主干.md) |
| ADR-003 | 编排和执行池（3 个治理编排槽 + 5 个问答执行槽） | [`ADR-003-主子Agent池.md`](../decisions/ADR-003-主子Agent池.md) |
| ADR-004 | 个人记忆隔离边界 | [`ADR-004-个人记忆隔离.md`](../decisions/ADR-004-个人记忆隔离.md) |
| ADR-005 | 混合 RAG 实现与重排选型 | [`ADR-005-RAG实现与重排选型.md`](../decisions/ADR-005-RAG实现与重排选型.md) |
| ADR-006 | P0 租约排队与重试预算 | [`ADR-006-P0租约排队与重试预算.md`](../decisions/ADR-006-P0租约排队与重试预算.md) |
| ADR-007 | 部署目标（4C4G 构建运行分离） | [`ADR-007-部署目标.md`](../decisions/ADR-007-部署目标.md) |
| ADR-008 | 文档治理分层 | [`ADR-008-文档治理分层.md`](../decisions/ADR-008-文档治理分层.md) |
| ADR-009 | 需求共创与验收前置 | [`ADR-009-需求共创与验收前置.md`](../decisions/ADR-009-需求共创与验收前置.md) |
| ADR-010 | 计划内只读步骤并行 | [`ADR-010-计划内步骤并行.md`](../decisions/ADR-010-计划内步骤并行.md) |
| ADR-011 | 运行控制与工作流 Skill | [`ADR-011-运行控制与工作流skill.md`](../decisions/ADR-011-运行控制与工作流skill.md) |
| ADR-012 | 运行时缺陷修复与连接预算 | [`ADR-012-运行时缺陷修复.md`](../decisions/ADR-012-运行时缺陷修复.md) |
| ADR-013 | Worker 运行时动态探测 | [`ADR-013-worker运行时探测.md`](../decisions/ADR-013-worker运行时探测.md) |
| ADR-014 | 入口限流保护与读缓存 | [`ADR-014-入口保护与读缓存.md`](../decisions/ADR-014-入口保护与读缓存.md) |
| ADR-015 | 多端并行登录端口 Cookie 隔离 | [`ADR-015-多端并行登录端口隔离.md`](../decisions/ADR-015-多端并行登录端口隔离.md) |
| ADR-016 | 助手路由身份与会话角色解耦 | [`ADR-016-助手路由身份与会话角色解耦.md`](../decisions/ADR-016-助手路由身份与会话角色解耦.md) |
| ADR-017 | 教师域准入与管理员入口调整 | [`ADR-017-教师域准入与管理员入口调整.md`](../decisions/ADR-017-教师域准入与管理员入口调整.md) |
| ADR-018 | 合并回归防护与审计日志脱敏 | [`ADR-018-合并回归防护与审计日志脱敏.md`](../decisions/ADR-018-合并回归防护与审计日志脱敏.md) |
| ADR-019 | 助教能力按课程授予（`course_assistants`） | [`ADR-019-助教能力按课程授予.md`](../decisions/ADR-019-助教能力按课程授予.md) |
| ADR-020 | 边缘守卫与服务端 10s 身份验签缓存 | [`ADR-020-边缘守卫与服务端身份缓存.md`](../decisions/ADR-020-边缘守卫与服务端身份缓存.md) |
