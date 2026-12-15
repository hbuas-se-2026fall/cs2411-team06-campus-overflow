# D5：CampusOverflow AI Git / GitHub 协作报告

<div class="verdict-banner">
  <strong>协作质量结论：</strong>项目历时 4 个迭代阶段（<code>2026-09-02</code> 至 <code>2026-12-13</code>），当前主干 <code>main</code>（基线 <code>1842f6f</code>，已合入 PR #20）累计 <strong>485 次非合并提交</strong>（含收口前全分支审计记录共 528 条，Conventional Commits 合规率 <strong>99.2%</strong>）；按目录统计，<strong>前端（181 次）、业务后端（170 次）、规格/ADR 文档（164 次）与 Agent（124 次）均衡协同演进</strong>，并通过跨两仓 47+ 次深度 Code Review 拦截了跨课助教越权、MySQL 误锁与前端外壳分流缺陷。
</div>

<div class="kpi-grid">
  <div class="kpi-card kpi-dark"><div class="kpi-num">485</div><div class="kpi-lbl">main 主干非合并提交</div><div class="kpi-sub">基线 1842f6f · 含 PR #20</div></div>
  <div class="kpi-card"><div class="kpi-num">99.2%</div><div class="kpi-lbl">提交规范合规率</div><div class="kpi-sub">约定式提交规范执行</div></div>
  <div class="kpi-card"><div class="kpi-num">47 PR</div><div class="kpi-lbl">王博洋跨两仓深度评审</div><div class="kpi-sub">45 正式 Review + 2 实质评论</div></div>
  <div class="kpi-card"><div class="kpi-num">20+ PR</div><div class="kpi-lbl">新仓主干合并评审</div><div class="kpi-sub">已打 v0.1.0 ～ v0.3.0</div></div>
</div>

---

## 一、仓库基本信息与分支协作流程

<p class="table-caption">表 1　代码仓库基本信息</p>

| 项目 | 内容 |
| --- | --- |
| 仓库地址 | `https://github.com/hbuas-se-2026fall/cs2411-team06-campus-overflow` |
| 里程碑标签 | 已有 `v0.1.0`、`v0.2.0`、`v0.3.0`；当前主干 `main` 基线 `1842f6fb5cad143ea673ae366908fbafa932b767`（PR #20 已合入），封版打标 **`v1.0-final`** |
| `main` 分支保护规则 | 已在 GitHub `Settings → Rules → Rulesets` 为 `main` 分支创建并启用活跃规则集（见图 2 实景截图） |
| 提交与合并规模 | 主干 `main` **485 次**非合并提交（含收口前全分支审计记录共 528 条）；新仓已合并 PR #1～#20（跨旧仓累计 50+ PR） |

<div class="figure-block">
  <img src="./交付/diagrams/d5_git_workflow.png" alt="图 1 GitHub Flow 协作与主干保护流程" style="max-width: 98%;"/>
  <p class="figure-caption">图 1　CampusOverflow AI GitHub Flow 短分支协作、自动 CI 与评审合入流程</p>
</div>

<div class="figure-block">
  <img src="./交付/diagrams/github_rulesets_main.png" alt="图 2 GitHub main 分支保护 Ruleset 实景截图" style="max-width: 94%;"/>
  <p class="figure-caption">图 2　GitHub 仓库 Settings → Rulesets 中 main 分支活跃保护规则集实景截图</p>
</div>

---

## 二、提交规范与三端子系统活跃度实测

- **Conventional Commits 实测合规率 99.2%**：解析全部 528 条非合并提交，仅 4 条（0.8%）为非标准前缀；其中 `feat` 184 次（34.8%）、`fix` 140 次（26.5%）、`docs` 124 次（23.5%）、`chore` 30 次（5.7%）、`test` 26 次（4.9%）、`perf/refactor/ci/build` 20 次（3.8%）。
- **三端子系统均衡推进**：按 `git log --name-only` 统计各目录涉及提交数，**`frontend/` 181 次、`backend/` 170 次、`docs/specs/wiki` 164 次、`agent/` 124 次、`deploy/tests/CI` 39 次**（单次跨端契约提交可同时触及多端），反映出前端、业务后端、Agent 与规格文档同步演进。

<div class="figure-block">
  <img src="./交付/diagrams/d5_commit_types.png" alt="图 3 528 次提交类型分布图" style="max-width: 88%;"/>
  <p class="figure-caption">图 3　非合并提交类型分布（Conventional Commits 合规率 99.2%）</p>
</div>

<div class="figure-block">
  <img src="./交付/diagrams/d5_module_commits.png" alt="图 4 各子系统提交活跃度分布图" style="max-width: 88%;"/>
  <p class="figure-caption">图 4　前端、业务后端、规格文档、Agent 与部署 CI 子系统提交活跃度实测</p>
</div>

---

## 三、成员贡献统计与月度节奏

<p class="table-caption">表 2　成员 Git 贡献统计（已结合成员实报数据与 main 基线 1842f6f 核对）</p>

| 成员 / GitHub 账号与署名 | 提交数（不含合并） | 合并 PR 数 | 参与 Review 数 | 有实质意见 Review | 关闭 Issue 数 | 主要负责目录与模块 |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| 谭迦木（2024117206 / `TVT-CC` / `SongF0140`） | **302**（主干 Contributors；跨分支 320） | **10** | **12** | **6** | **8** | `backend/`（4.5 层/治理双环）、`agent/`、`specs/`、`docs/decisions/` |
| 张志轩（2024117111 / `Liameab`） | **125**（`frontend/` 81 次） | **9** | **2** | **0** | **0** | `frontend/`（三端布局/BFF/`check:rules`/PR #20）、压测脚本与文档 |
| 王博洋（2024117155 / `GnaibA` / `Biang`） | **17**（跨迁移前后两仓） | **1**（另 PR #27 五次提交） | **47**（45 正式 + 2 评论） | **12** | **4** | 跨两仓全流程 Code Review、封禁/解禁持久审计、`docs/team/` 与前后端验收 |
| 石洹毓（2024117161 / `YUYUzi-0221`） | **9**（含 T-02/Issue #4） | **2**（含旧仓 PR #9） | **4** | **2** | **3** | 早期用户/任务模块与冲突解决、`deploy/` 编排校验与 217 项回归验收 |
| 蒋鑫海（2024117158 / 部署测试专项） | 运维脚本与线上实测 | **1** | **3** | **1** | **2** | 沙箱容器、CI 验证、`106.54.208.203` 4C4G 三端口部署与压测验收 |

<div class="figure-block">
  <img src="./交付/diagrams/github_insights_contributors.jpg" alt="图 5 GitHub Insights Contributors 实景截图" style="max-width: 96%;"/>
  <p class="figure-caption">图 5　GitHub Insights → Contributors 实景（TVT-CC 为谭迦木 302 提交；Liameab 为张志轩 122 提交；GnaibA 为王博洋 20 提交）</p>
</div>

<div class="figure-block">
  <img src="./交付/diagrams/github_insights_commit_activity.png" alt="图 6 GitHub Insights Commit Activity 周提交柱状图" style="max-width: 96%;"/>
  <p class="figure-caption">图 6　GitHub Insights → Commit Activity 过去一年每周提交分布（2026 年 9–12 月持续推进，非期末突击）</p>
</div>

---

## 四、Code Review 规范与三端实质拦截案例

团队在每个 PR 合并前统一核验 4 项评审清单：① 至少 1 名同伴完成代码审阅；② 后端通过 `import-linter 5/5`、前端通过 `check:rules 4/4`；③ 安全与权限边界（输入校验、越权拦截、密钥脱敏）无遗漏；④ 缺陷修复必须附带可复现回归测试。

<p class="table-caption">表 3　覆盖后端与前端的实质 Code Review 拦截记录（模板 E 表 20）</p>

| PR 编号与分支 | 涉及端 | 评审提出的核心问题 | 落地修改与关联提交 |
| --- | :---: | --- | --- |
| **旧仓 PR #28**<br>助教权限边界（评审人：王博洋 `GnaibA`） | 前端 + 后端 | 发现助教审核入口错误依赖课程管理权限，且认证助教被放行进入整个教师端；同时指出规格文档残留口径不一致 | 审核入口移至教师工作台，教师端守卫收窄为教师/管理员；随后在王博洋发起的 PR #29 中统一全项目阶段与契约说明 |
| **新仓 PR #15**<br>`feat/approvals-preview` | 业务后端 | 助教资格若保留在 `users` 表全局字段，会导致 A 课获批助教在 B 课越权推荐/认证，且违反单一事实源 | 新建 `course_assistants(course_id, user_id)` 联合唯一表并删除 `users` 全局助教列；Agent 上下文改传 `assistant_course_ids`（`10056f5` / ADR-019） |
| **新仓 PR #17**<br>`security/p0-review-fixes`（评审人：王博洋 `GnaibA`） | 业务后端 | ① 生产 token 接线、JWT 跨 worker 吊销与后台租约续租缺失；② 复审发现 MySQL 同条 UPDATE 致第 4 次错密码即锁定及 Alembic 多头分叉 | 拆分登录防爆破为两条独立 SQL UPDATE 并补真实 MySQL 第 4/5 次测试；补全租约续租并合并 Alembic 单头（`a471553`、`6f1e8c12`） |
| **新仓 PR #18 & #20**<br>`perf/backend-access-log` / 前端收口 | 前端 + 压测 | ① 管理端与教师端共用公共页存在 `bareContent` 嵌套；② 生产构建残留内部样例路由与未实现占位入口 | 收敛三端外壳分流与显式 `mode`（ADR-016），PR #20 移除内部泄露页与占位入口并扩充前端测试至 683 项 |

---

## 五、协作问题复盘：迁移分叉与 CI 回源故障

<div class="callout-box">
  <strong>① 问题现象：</strong>Sprint 4 多分支并行收口期间，先后遭遇 <strong>Alembic 迁移多头分叉冲突</strong> 与 <strong>GitHub Actions 中 <code>uv run</code> 回源镜像返回 403</strong> 导致 CI 阻塞。<br/>
  <strong>② 解决过程：</strong>执行 <code>alembic merge heads</code> 合并单头（<code>a471553</code>、<code>704ba639</code>）并新增自动化测试锁死单头与版本号长度（<code>6f1e8c12</code>）；调整 <code>.github/workflows/ci.yml</code>，CI 安装阶段固定官方 PyPI，执行测试使用 <code>uv run --no-sync</code>（<code>7d23ff7</code>）。<br/>
  <strong>③ 长期预防：</strong>把“合并前本地必跑 <code>alembic heads</code> + <code>lint-imports</code> + <code>check:rules</code>”写入团队 DoD 门禁，避免同类问题重演。
</div>
