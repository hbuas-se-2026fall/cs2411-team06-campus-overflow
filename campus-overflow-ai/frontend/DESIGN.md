# DESIGN.md

> **CampusOverflow AI 视觉设计系统**（依据 `Z_SKILL` 视觉设计规范与 `awesome-design-md` 中 **Claude / Anthropic** 人文学术纸墨编辑风定制）
> 所有前端组件与页面必须以本文件为视觉单一事实源，禁止在 `.ts/.tsx` 中硬编码 `#RRGGBB` 色值，统一通过 `src/app/globals.css` 的 `@theme` token 引用。

---

## 项目信息

- **项目名称**: CampusOverflow AI（高校课程智能问答平台）
- **设计更新**: 2026-12-31
- **参考设计**: Claude (`awesome-design-md/design-md/claude/DESIGN.md`) + Anthropic (`awesome-design-md/design-md/anthropic/DESIGN.md`) + `Z_SKILL/视觉设计系统.md`
- **视觉气质**: 印刷精良的人文学术研究年刊。通篇以**暖象牙纸（`#FAF9F5`）**为画布，**深炭墨（`#141413`）**为主字色，**温润暖石发丝线（`#E2DCD0`）**构筑层级，克制使用**深陶土赤陶（`#B44B28`）**作为主操作强调色，并借**暖炭黑反色展卡（`#181715`）**与**展开书页几何线稿**形成明暗节奏；主标题全部使用人文衬线宋体，**彻底摒弃廉价 SaaS 塑料蓝按钮、刺眼纯白方块、厚重投影与花哨噱头动效**。
- **使用者与首屏任务**:
  - 学生端（`/`）：首屏一眼理解平台定位与课程讨论规模，直接发问或按规整单行/双行筛选条浏览问题；未登录游客看到优雅的登录引导而非刺眼红色报错。
  - 教师端（`/teacher`）：首屏直达负责课程、待处理工单、动态调课与助教审核。
  - 管理端（`/admin`）：深炭墨侧栏 + 暖象牙纸工作区，高可读呈现指标、快捷入口、审批队列与追踪时间轴。
- **保持不变**:
  - 宪法 C-01（全简体中文界面，仅保留 `CampusOverflow` 品牌名）、C-04（禁用大面积蓝紫渐变）。
  - 全部现有路由、权限边界、无障碍名称、键盘焦点与 Vitest 测试契约（`bg-brand`、`bg-danger`、`h-10`、`h-9`、`co-focusable` 等）。

---

## 颜色系统

所有前景/背景色对均按 WCAG 2.2 AA（正文 ≥ 4.5:1，大字 ≥ 3:1）校准。

### 纸面与中性色（Warm Ivory Parchment + Oat Stone）

```css
--color-canvas: #faf9f5;       /* 主画布：暖象牙纸（绝不用冷灰白或刺眼纯白做底） */
--color-panel: #f3efe6;        /* 二级面板：燕麦暖石（筛选栏、标签底、次级区块） */
--color-line: #e2dcd0;         /* 发丝边框：暖石细线（1px） */
--color-ink: #141413;          /* 主文字：Anthropic 深炭墨黑（对比度 > 17:1） */
--color-ink-muted: #4a4843;    /* 次要正文：暖炭灰（对比度 > 8.5:1） */
--color-ink-subtle: #6c6a64;   /* 辅助元信息：暖石灰（对比度 > 5.0:1） */
```

### 主色与强调色（Calibrated Terracotta，对比度 ≥ 5.2:1）

```css
--color-brand: #b44b28;          /* 深陶土赤陶：主操作按钮、链接、编号强调（配白字 5.25:1） */
--color-brand-strong: #8f381b;   /* 悬停深赤陶（配白字 7.3:1） */
--color-brand-soft: #f7eae3;     /* 极浅赤陶薄釉底（选中态/轻提示底） */
--color-brand-line: #e4bfb0;     /* 浅赤陶细边框 */
--color-highlight: #efe5d5;      /* 暖羊皮纸高亮底（深炭墨字 > 14:1；深底上亮字 > 13:1） */
--color-highlight-soft: #f7f2e8; /* 浅羊皮纸底 */
--color-pop-orange: #c96442;     /* 暖珊瑚陶土：仅用于插画线条与细微装饰点缀 */
--color-pop-orange-soft: #fbf0eb;
```

### 深炭墨反色表面（Inverted Charcoal Editorial Surfaces）

```css
--color-night: #181715;        /* 深炭黑表面：管理端侧栏、首页深色展卡、登录左侧展板 */
--color-night-soft: #252320;   /* 深炭浮层/悬停态 */
--color-night-line: #3a3732;   /* 深色 1px 暖发丝线 */
--color-night-ink: #faf9f5;    /* 深底暖象牙主字 */
--color-night-muted: #a6a29a;  /* 深底暖灰次字 */
```

### 语义色（Harmonized Scholarly Semantics）

```css
--color-success: #2f6f4e;      /* 松墨绿：已解决 / 通过 */
--color-success-soft: #e9f3ed;
--color-success-ink: #1e4d35;
--color-warning: #9a5b13;      /* 琥珀棕：待处理 / 未解决 */
--color-warning-soft: #fbf1df;
--color-warning-ink: #74420c;
--color-danger: #a63232;       /* 朱砂红：危险 / 封禁 / 错误 */
--color-danger-soft: #faeaea;
--color-danger-ink: #7f2121;
--color-danger-line: #e5b4b4;
```

---

## 字体系统

### 字体族（人文衬线标题 + 清晰无衬线正文 + 等宽数字代码）

```css
--font-editorial: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "Georgia", serif;
--font-display: var(--font-editorial);
--font-sans: "PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
--font-mono: "SFMono-Regular", "Cascadia Code", "JetBrains Mono", Consolas, monospace;
```

**核心规则**：
- **所有页面主标题（`.co-display`）与区块标题（`.co-heading`）采用人文衬线宋体**，字重克制在 `500 / 600`（严禁笨重 `900` 黑体压迫感），靠字号落差、留白与暖炭墨质感建立书卷高级感。
- **正文、按钮、导航、表格**使用 `--font-sans`，行高 `1.6`；数值、计数、编号、追踪号统一启用 `tabular-nums`。

---

## 表面、圆角与阴影（Flat Editorial Elevation）

```css
--radius-sm: 4px;
--radius-md: 8px;
--radius-lg: 12px;
--shadow-card: 0 1px 0 rgb(20 20 19 / 3%);                       /* 几乎无阴影，靠暖石纸面与 1px 发丝线分层 */
--shadow-hover: 0 4px 16px -8px rgb(20 20 19 / 10%);             /* 仅悬停极轻抬升 */
--shadow-floating: 0 12px 36px -12px rgb(20 20 19 / 16%);        /* 仅弹窗/抽屉/下拉浮层 */
```

- **原则**：禁止给普通卡片堆叠厚重蓝/黑投影；卡片背景优先 `#fdfcf9`（极柔和暖白，用 `bg-canvas` 或自定义暖卡表面类 `.co-paper-card`）配 1px `border-line`，与 `#faf9f5` 画布形成细腻纸张叠层。
- **顶栏（学生端 & 教师端）**：采用 Claude/Anthropic 标志性**暖象牙纸通透顶栏**（`bg-canvas/95 backdrop-blur-md border-b border-line text-ink`），高 `64px`，底部 1px 暖发丝线，选中项用燕麦暖石柔胶囊（`bg-panel text-ink`），主行动按钮用深炭墨或深陶土。
- **管理端侧栏 & 重点展卡**：采用 Anthropic **深炭墨反色块（`bg-night text-night-ink`）**形成庄重明暗节拍。

---

## 间距与对齐规范

```css
--spacing-xs: 4px;
--spacing-sm: 8px;
--spacing-md: 16px;
--spacing-lg: 24px;
--spacing-xl: 32px;
--spacing-2xl: 48px;
```

- **筛选栏强约束**：所有筛选控件（课程选择、标签搜索、标签选择、排序/状态分段、时间筛选、操作按钮）**严格同高 `h-10`（40px）**、水平基线整齐，严禁把两个输入框上下堆叠撑破筛选条高度。
- **五态强约束**：未登录访问首页 `/` 时如接口返 401，渲染沉静暖象牙纸登录引导卡，不显示多块刺眼红色「加载失败」框；真实网络/5xx 故障仍显示 `ErrorState` 与重试按钮。

---

## 验收门禁

1. `python D:\Z_SKILL\workflows\development\owner-engineering-playbook\scripts\design_lint.py campus-overflow-ai/frontend`（核对色值来源）
2. `npm run check:rules`（0 提示、0 硬编码色值）
3. `npx tsc --noEmit`、`npm run lint`、全量 `npm test`、`npm run build`
4. 线上/浏览器实景截图核对：学生端首屏（登录态 + 游客态）、筛选栏对齐、课程目录、问题详情、登录页、教师工作台、管理总览、375px 手机端零溢出。
