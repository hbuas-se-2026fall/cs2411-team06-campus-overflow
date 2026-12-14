# 公开页外壳按身份分流（角色壳导航收口）

- 日期：2026-12-09
- 范围：`campus-overflow-ai/frontend`
- 触发：复核三条前台壳层与路由问题（管理端「教学管理」跨壳、教师壳返回链接固定 `/`、`/me` 与 `/notifications` 落在 `(student)` 组）。

## 一、问题核验结论

| # | 反馈 | 代码现状 | 结论 |
| --- | --- | --- | --- |
| 1 | 管理端侧栏「教学管理」直接跳 `/teacher/courses`，点进去变成教师壳 | `ADMIN_MENU_ITEMS` 14 项中无「教学管理」，课程入口为「课程管理」→ `/admin/courses`；全仓 `教学管理` 仅剩 `api/courses.ts` 一句注释 | 已于 ADR-017（2026-12-02）移除，本次只补测试守卫 |
| 2 | `TeacherShell` 硬编码「← 返回学生端」，管理端进去回不到 `/admin` | 硬编码在 `TeacherBackLink.tsx` 的 `href="/"`；且该入口只对认证研究生助教渲染，教师与管理员看不到任何返回项 | 部分成立：管理员已由 ADR-017 拦在 `/teacher/**` 外（302 `/403`），但教师落在公开页时确实无回工作台的入口 |
| 3 | `/me`、`/notifications` 在 `(student)` 路由组，管理端访问必然套学生端导航 | 该组 layout 原为纯 `TopNav`，不看身份 | 成立，本次修复 |

## 二、设计依据

- [AdminSidebar.tsx](../../../campus-overflow-ai/frontend/src/features/layout/AdminSidebar.tsx) `ADMIN_MENU_ITEMS`：无跨壳入口；`/admin/assistant-certifications` 承载原教师侧助教认证。
- [ADR-017](../../decisions/ADR-017-教师域准入与管理员入口调整.md)：管理侧栏移除指向 `/teacher/courses` 的「教学管理」，`/teacher/**` 仅教师 + 认证助教可进。
- [access-policy.ts](../../../campus-overflow-ai/frontend/src/shared/utils/access-policy.ts) `decideTeacherAccess`：管理员 → `forbidden`（302 `/403`）。
- [server-auth.ts](../../../campus-overflow-ai/frontend/src/shared/utils/server-auth.ts)：身份来自 `GET /api/users/me` 验签，成功身份按 Token 缓存 10s、同 Token 并发合并，故 layout 增加一次身份读取不会放大成每页一次后端往返。
- [ADR-020](../../decisions/ADR-020-边缘守卫与服务端身份缓存.md) 边缘守卫原则：`proxy.ts` 只判登录 Cookie 有无，角色裁决留在服务端 layout。
- 宪法 C-01（文案简体中文）、C-04（清爽现代，不引入新视觉体系）；`.trae/rules/coding-style.md`（函数 ≤ 80 行、只对非自明逻辑注释）。

## 三、改动

1. `(student)/layout.tsx`：由纯 `TopNav` 改为 async Server Component，`getServerMe()` 验签后按 `shellKindFor(me?.role)` 选壳——管理员 `AdminShell`、教师 `TeacherShell`、游客/学生 `TopNav`。伪造 Cookie 只会退回学生端外壳。
2. `shell-kind.ts`（新增）：`shellKindFor` 单一判定点，只认服务端角色，不做端口/来源猜测。
3. `AdminShell` / `TeacherShell` 新增 `bareContent`：公开页自带 `<main>` 与内边距，借用外壳时不再嵌套主地标与双重留白。
4. `TeacherBackLink`：抽出纯函数 `shellReturnNavFor(role, isAssistant, pathname)` 按角色 + 路径分流——认证助教 →「← 返回学生端」`/`；教师且在 `/teacher/**` 外 →「← 返回教师端」`/teacher`；教师已在 `/teacher/**` 内、管理员、未登录 → 不渲染。
5. `AdminTopbar`：新增 `pageLabelFor` 兜底面包屑，管理员落在公开页（`/me`、`/notifications`、`/courses`…）时不再一律显示「治理总览」。

## 四、验证记录

| 项 | 命令 | 结果 |
| --- | --- | --- |
| 壳层相关单测 | `npx vitest run src/features/layout src/app/(student)/layout.test.tsx src/app/admin/layout.test.tsx src/app/teacher/layout.test.tsx` | 11 文件 / 77 项通过 |
| 类型检查 | `npx tsc --noEmit` | 通过（无输出） |
| Lint | `npm run lint` | 通过，0 error |

新增/更新用例：

- `shellReturnNavFor` 6 项：教师区内不重复给入口、教师公开页回 `/teacher`、`/teachers-help` 不误判为教师区、认证助教恒回学生端、管理员无教师壳返回项、学生与未登录无返回项。
- `TeacherBackLink` 组件 5 项：教师区内不渲染、教师公开页渲染「← 返回教师端」、管理员两个入口都不渲染、认证助教回 `/`、未认证研究生不渲染。
- `StudentLayout` 4 项：admin → `AdminShell`、teacher → `TeacherShell`、student/未登录 → `TopNav`、借壳时 `bareContent` 为 `true`。
- `AdminShell` 1 项：`bareContent` 下页内 `<main>` 是唯一主地标。
- `pageLabelFor` / `AdminTopbar` 6 项：中性页面包屑按页面名显示。

## 五、决策说明

- **不搬目录，改组布局**：把 `/me`、`/notifications` 挪到新路由组需要动 17 个页面且会改变组语义；在 `(student)/layout.tsx` 按身份换壳即可覆盖全组公开页（广场、课程、榜单、提问…），一处修复。
- **代价（已接受）**：该组 layout 调用 `cookies()` 后整组由静态预渲染转为动态渲染。取舍理由——这些页面本就依赖登录态做交互，动态渲染换来「管理端从任何公开入口进来都保持管理端左栏」，且身份读取有 10s 缓存与并发合并兜底。
- **放弃**：让学生端 `TopNav` 在客户端识别管理员再渲染侧栏——会出现「先学生壳后管理壳」的闪变，且与 ADR-020「角色裁决在服务端」相悖。
- **保留 ADR-017 边界**：管理员仍不进 `/teacher/**`（302 `/403`），因此不给 `TeacherBackLink` 加管理员分支——那是不可达死代码；管理员在公开页拿到的是 `AdminShell`。
- **教师返回项只在教师区外出现**：`/teacher/**` 内自身即工作台，重复入口无意义。
- 遗留：`/` 根路径对管理员仍是广场内容（只是换成管理端外壳），若后续要「管理端落地页」，属产品决策，不在本次范围。
