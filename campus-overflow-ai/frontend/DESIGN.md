# DESIGN.md

> **CampusOverflow AI 视觉设计系统**（依据 `Z_SKILL` 视觉设计规范与 `awesome-design-md` 中 **Claude / Anthropic** 人文学术纸墨编辑风定制）
> 所有前端组件与页面必须以本文件为视觉单一事实源，禁止在 `.ts/.tsx` 中硬编码 `#RRGGBB` 色值，统一通过 `src/app/globals.css` 的 `@theme` token 引用。

---

## 项目信息

- **项目名称**: CampusOverflow AI（高校课程智能问答平台）
- **设计更新**: 2026-12-31
- **参考设计**: Claude (`awesome-design-md/design-md/claude/DESIGN.md`) + Anthropic (`awesome-design-md/design-md/anthropic/DESIGN.md`) + `Z_SKILL/视觉设计系统.md`
- **视觉气质**: 印刷精良且富于精密机械律动的**藏书阁天文仪 × 人文学术研究年刊（繁复动力学美学）**。通篇以**暖象牙纸（`#FAF9F5`）**为画布，**深炭墨（`#141413`）**为主字色，**温润暖石发丝线（`#E2DCD0`）**构筑层级，克制使用**深陶土赤陶（`#B44B28`）**作为主操作强调色，并借**暖炭黑反色展卡（`#181715`）**、**双轨交错缓转天文仪**、**雕版卷草角饰**、**指针追随暖光与 3D 纸面微倾**、**旋转学术蜡封印章**及**时间轴流动光束**构筑明暗与动静节奏。中文标题用清晰、略收紧的现代黑体，品牌名与大号指标数字用衬线体。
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
--color-slate-accent: #44627a; /* 黛青蓝：用户、回答与追踪信息 */
--color-slate-soft: #edf2f6;
--color-slate-ink: #2c465c;
```

---

## 字体系统

### 中文标题与正文

`--font-display` 与 `--font-sans` 使用同一套现代无衬线字体。macOS 优先使用苹方或冬青黑体，Windows 优先使用 Microsoft YaHei UI 或微软雅黑，其他平台回退到 Noto Sans SC 和系统无衬线字体。

| 信息层次 | 样式 | 用法 |
| --- | --- | --- |
| 页面标题 | `.co-display` | 字重 700，行高 1.24，字距 −0.025em。认证页在 320px 和 375px 宽度均保留单行标题。 |
| 区块标题 | `.co-heading` | 字重 600，行高 1.38，字距 −0.015em。适用于工单区、快捷入口和事件标题。 |
| 栏目标记 | `.co-kicker` | 12px，字重 600，用于页面标题上方的短分类名。 |
| 正文与控件 | `font-sans` | 正文行高 1.6，按钮和导航用中等字重。 |

### 品牌、指标与追踪号

- `font-editorial` 仅用于英文品牌名 **CampusOverflow** 和大号纯数字指标，优先使用 Georgia、Cambria。中文标题统一使用 `co-display` 或 `co-heading`，不叠加衬线字体。
- 计数和时间使用 `tabular-nums`。无数据时保留原有占位符，追踪号使用 `font-mono` 并允许长串换行。

---

## 表面、圆角与阴影

圆角与阴影取自 `src/app/globals.css`。小、中、大圆角依次为 6px、10px、14px。常规卡片用 `shadow-card`，悬停时用 `shadow-hover`，表单、弹窗和抽屉用 `shadow-floating`。

| 层级 | 样式 | 使用位置 |
| --- | --- | --- |
| 画布 | `bg-canvas co-grid-bg` | 认证页表单区、教师和管理工作区。56px 网格叠加顶部暖光。 |
| 内容 | `co-surface` | 指标、工单、快捷入口和事件面板。暖石细边配轻微内高光。 |
| 浮层 | `co-surface-elevated` | 登录与注册共用一张表单卡，内边距为 `p-7 sm:p-9`。 |
| 深色展板 | `co-night-surface` | 管理侧栏和认证页左侧。书页线稿用赤陶与暖象牙色，图标使用当前文字色。 |

### 繁复美学与编排动效体系

动效使用语义 CSS 变量，由 CSS、SVG 和 WebGL 绘制。三种 WebGL 画布共用帧调度，标签页隐藏或画布离开预留的 80px 可视边距后停止调度。开启系统“减少动态效果”时，画布只绘制静态帧。改变窗口大小后，绘图缓冲区尺寸变化的可见画布补绘一帧，离屏画布在重新可见时补绘。切换系统偏好无需刷新页面。

| 原语 / 组件 | 用途 | 使用位置 |
| --- | --- | --- |
| `WebGLPageCanvas` / `WebGLArmillaryCanvas` / `WebGLGildedBackdrop`（`src/shared/webgl/`） | 零依赖 WebGL2/WebGL1 3D 实体曲面与着色器引擎（启用 `DEPTH_TEST` 与解析法线光照）：运行时从 CSS token 取色（零硬编码色值），提供全屏 3D 立体曲面绸带高光、4 层斜切倒角 3D 金属浑天仪圆环 + 切面晶核 + 起伏鎏金波浪曲面 + 360 颗螺旋星尘，以及卡片 3D 动态丝绸波浪网格；`prefers-reduced-motion` 下渲染单帧静止，标签页不可见自动休眠 | 三端全屏画布、首页深色天文仪展卡、登录左侧展台、AI 观象台、AI 回答卡、三甲冠军领奖台、课程详情展幅、管理端侧栏及全部异常/404/403 展台 |
| `SpotlightSurface`（`ornateCorners` / `filigree` / `tilt`） | CSS 自定义属性 `--co-mx/--co-my/--co-rx/--co-ry` 零重渲染指针追随暖光、雕版卷草四角纹饰与 ±2.4° 纸面 3D 微倾（表单输入卡片不启用 `tilt`） | 首页天文仪 Hero、游客展卡、课程卡、三甲领奖台、AI 回答与观象台、管理/教师指标与审批队列 |
| `HeroEditorialArtwork` / `AuthAstrolabeArtwork` / `ObservatoryOrbArt` / `PageAtmosphereBackdrop` | 双轨逆向缓转天文仪星盘、描边展开典籍、AI 观象台旋转星核与三端环境天光底纹 | 首页、登录注册、三端壳层、AI 助手与 Agent 观测台 |
| `ScholarSealMark` / `CourseDisciplinePattern` / `OrnateRuleDivider` / `OrnateSectionCrest` | 28s 旋转学术蜡封印章、悬停放旋四色学科几何纹章与页头/区块菱星分隔饰带 | 采纳回答、官方助教认证、榜单前三甲、课程卡与 `PageHeader` |
| `.co-stagger-in` / `.co-card-kinetic` / `.co-filigree-card` / `.co-btn-sheen` / `.co-ribbon-shine` | 55ms 错峰弹性浮现、卡片轻抬阴影扩散、顶部赤陶流光发丝、按钮斜向扫光与徽标丝带流光 | 全站列表、网格卡片、主操作按钮与荣誉徽章 |
| `.co-timeline-track` / `.co-pulse-ring` / `.co-number-rise` / `.co-vote-pop` / `.co-tab-active` | 竖向时间轴流动暖金光束、活体同心脉动环（未读/活跃沙箱/流式推理/待审）、数字跃动与投票/页签弹性反馈 | Agent 运行步骤、最近事件、声望流水、调课记录、通知中心、8 槽沙箱与投票控件 |

### 导航与反馈

- 顶栏高 64px，使用通透暖纸底、背景模糊和下沿微阴影。学生端当前项使用 `bg-highlight`，教师端页签配赤陶下划线，管理端当前项在深色侧栏左侧显示赤陶竖线。
- 主按钮用 `bg-brand` 配内高光，次按钮用暖纸底与发丝边。危险操作保留 `bg-danger`。标签的井号和状态圆点均为装饰，状态含义始终有文字说明。
- 教师与管理指标配语义色图标，悬停时轻抬。工单用琥珀和松绿区分待处理与历史。最近事件用细线串联，时间与追踪号分开排版。
- 保留可见的键盘焦点与可访问名称。尊重用户的减少动态效果设置，关闭装饰性位移和过渡。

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
5. 在 WebGL 1 和 WebGL 2 中分别验证曲面着色器链接成功。开启“减少动态效果”，缩放窗口后确认天光、浑天仪和游客卡片的曲面均按新尺寸绘制，静止后绘制次数不再增长。恢复动态效果后，确认浑天仪滚出视口时停帧，滚回后继续绘制。
