# 编辑器界面改版实践：Tailwind 集成与样式 / 布局 / 交互规范

> 状态：已落地（`apps/editor`，2026-10）
> 范围：`apps/editor/src`（编辑器外壳与三个面板）
> 不受影响：被拖入画布的组件渲染链（`packages/components` 等）仍用原生 `style` / Emotion，不引入 Tailwind
> 目标读者：准备按同一套规范改造其他应用（如 `apps/admin`）的前端同学

---

## 1. 背景与目标

改版前编辑器存在三类问题：

1. **样式写法三套并存**：Emotion `css()`、SCSS、内联 `style` 混用，同一个面板的间距/颜色散落在多个文件里。
2. **没有设计语言**：间距、圆角、字号靠手写数值，`cs` 原子样式对象（已删除）与 Element Plus 默认值互相打架。
3. **Element Plus 深度覆盖无处安放**：`[&_.el-xxx]` 任意变体可读性差，且因为分层问题经常"写了不生效"。

改版的目标不是换皮，而是建立三条稳定规则：

- **谁消费这份样式，就用什么写**（分层职责，见 §2）；
- **所有颜色 / 圆角 / 阴影来自运行时 CSS 变量**，浅色深色自动跟随，不重建构建配置；
- **EP 内部节点有唯一的适配层**，不再散落在业务文件里。

---

## 2. 样式分层模型（最重要的一节）

| 样式类别                                                     | 写法                                        | 落点                                          |
| ------------------------------------------------------------ | ------------------------------------------- | --------------------------------------------- |
| 编辑器自绘界面（布局、面板、按钮、列表、卡片、徽标……）       | Tailwind utilities，条件拼接用 `cn()`       | 各组件文件里的 `xxxClass` 常量                |
| Element Plus 内部节点皮肤（`.el-tabs__*` / `.el-input__*`）  | 普通 CSS + 作用域类名                       | `apps/editor/src/style/element-plus-skin.css` |
| 真正由运行时数据决定的尺寸 / 位置                            | 原生 `style` 对象                           | 画布宽度、选中框坐标、拖拽透明度              |
| 被拖进画布的组件、共享包（`components` / `ui` / `renderer`） | 原生 `style` / Emotion，**不引入 Tailwind** | 保持原样                                      |
| 全局 reset                                                   | `@import 'normalize.css' layer(base)`       | `apps/editor/src/style/tailwind.css`          |

**判断方法**：这段样式描述的是「编辑器自己的界面」还是「第三方组件内部结构」？前者 Tailwind，后者进 skin 文件；再问一句「值是不是运行时才知道」，是就内联。

---

## 3. Tailwind 集成

### 3.1 构建

`apps/editor/vite.config.ts` 只加一个插件：

```ts
import tailwindcss from '@tailwindcss/vite';

plugins: [tailwindcss() /* monaco 等 */];
```

仓库里**没有** `tailwind.config.*` / `postcss.config.*` —— Tailwind v4 采用 CSS-first 配置。

### 3.2 入口文件 `apps/editor/src/style/tailwind.css`

```css
@layer theme, base, components, utilities;

/* reset 必须进 base 层 */
@import 'normalize.css' layer(base);
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);

@custom-variant dark (&:is(.dark *));

@source '../'; /* 相对本文件，只扫 editor 源码 */
```

三条硬约束：

1. **不引 preflight**。编辑器同时承载 Element Plus 和低代码画布，preflight 的全局 reset 会改掉 EP 与用户页面样式的默认表现。
2. **normalize 必须进 `layer(base)`**。直接 `import 'normalize.css'`（未分层）会压过 `@layer utilities`：`button, input { font-size: 100%; line-height: 1.15 }` 会让按钮上的 `text-[12px]` 直接失效 —— 这是改版中真实踩到的坑（顶栏统计条整条变大）。
3. **`@source` 指向 `src` 根**。v4 靠源码里的完整字面量扫描生成 CSS，因此禁止 `text-${color}` 这类拼接。

### 3.3 语义 token 映射

`@theme` 把 Tailwind 色板名映射到 `@free-code/ui` 运行时注入的 CSS 变量（浅色/深色/样式集切换不重建 CSS）：

| 分组     | 示例                                                                               | 对应变量                                           |
| -------- | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| 品牌     | `bg-primary` `text-primary-foreground`                                             | `--primary-color*`                                 |
| 文字     | `text-foreground` `text-foreground-secondary` `text-foreground-emphasis`           | `--foreground-color-*`                             |
| 背景     | `bg-background` `bg-background-subtle` `bg-background-white` `bg-background-hover` | `--background-color-*`                             |
| 边框     | `border-border` `border-border-light` `border-border-strong`                       | `--border-color-*`                                 |
| 反馈     | `text-danger` `bg-warning` …                                                       | `--danger-color*` 等                               |
| 圆角     | `rounded-base` `rounded-sm` `rounded-lg` `rounded-full`                            | `--border-radius*`                                 |
| 阴影     | `shadow-token-sm` `shadow-token-md` `shadow-token-lg` `shadow-token-focus`         | `--shadow-*`（刻意避开 Tailwind 原生 `shadow-sm`） |
| 控件高度 | `h-control-sm` `h-control` `h-control-lg`                                          | `--control-height-*`                               |

自定义 utility 只有三个：`flex-c` / `flex-ac` / `flex-bc`。

### 3.4 `cn()` 工具

`apps/editor/src/utils/cn.ts`：过滤 `false / null / undefined / ''` 后空格拼接，**不做冲突消解**（不引 tailwind-merge）。同一属性冲突靠写代码时避免，不靠运行时兜底。

### 3.5 导入顺序

`main.ts`：

```ts
import './style/tailwind.css'; // 先
import './style/element-plus-skin.css'; // 后
```

skin 文件不进任何 `@layer`，需要排在 Tailwind 之后、与 EP 自身样式同层竞争。

---

## 4. 设计 token 与视觉语言

### 4.1 取值（来自 `packages/ui/src/Themes/tokenCatalog.ts`）

浅 / 深成对定义，参考 shadcn-vue 的中性灰阶（zinc），只有一组色相：

| Token                          | Light     | Dark      | 语义                           |
| ------------------------------ | --------- | --------- | ------------------------------ |
| `--primary-color`              | `#3185dc` | `#3b82f6` | 主色（深色只提亮，不换色相）   |
| `--foreground-color`           | `#3f3f46` | `#d4d4d8` | 默认正文                       |
| `--foreground-color-secondary` | `#71717a` | `#a1a1aa` | 次要文字 / 说明                |
| `--foreground-color-emphasis`  | `#18181b` | `#fafafa` | 标题 / 强调                    |
| `--background-color`           | `#ffffff` | `#18181b` | **表面**：卡片、面板、外壳     |
| `--background-color-subtle`    | `#f4f4f5` | `#232327` | **次级面**：栏位、表头、斑马纹 |
| `--background-color-emphasis`  | `#ececee` | `#0c0c0e` | **画布**：卡片背后的页面底色   |
| `--background-color-hover`     | `#f4f4f5` | `#2a2a2f` | 悬浮态                         |
| `--background-color-active`    | `#e4e4e7` | `#34343a` | 按下 / 选中态                  |
| `--border-color`               | `#e4e4e7` | `#333338` | 默认边框                       |
| `--border-color-light`         | `#ececee` | `#2a2a2f` | 发丝级分隔线                   |
| `--border-color-strong`        | `#d4d4d8` | `#4a4a52` | 输入框 / 需要更清晰的分隔      |

深色下的层次关系（由暗到亮）：画布 `#0c0c0e` → 表面 `#18181b` → 次级面 `#232327` → 悬浮 `#2a2a2f` → 按下 `#34343a`。
浅色正好相反：画布 `#ececee` → 表面 `#ffffff` → 次级面 `#f4f4f5`（次级面在表面上略深一档）。
**两侧都用「画布 ↔ 表面」的明暗差托起卡片，卡片本身不靠阴影。**

- 圆角：`--border-radius` 6px、`-sm` 4px、`-lg` 8px、`-full` 9999px。
- 阴影：sm 1px 级、md 4/12、lg 12/32、focus 3px 主色环；深色投影更重、只做补充。
- 控件高度：sm 28 / base 32 / lg 40。
- 字号阶梯：12 / 13 / 14 / 16 / 20 / 24；行高 1.25 / 1.5 / 1.75。
- 过渡：120 / 200 / 320ms，缓动 `cubic-bezier(0.4, 0, 0.2, 1)`。
- `color-scheme` 随 `html.dark` 切换，原生滚动条 / 表单控件自动跟随。

### 4.2 视觉语言

> **白色主面 + 浅灰次级面 + 极细浅边框 + 一个主色强调点。**

- 阴影克制：静止不用阴影，hover 用 token-sm，选中用 `0 1px 2px rgba(0,0,0,.08~.12)`。
- 文字层级靠字号（13 / 12 / 11）和两档色（`foreground` / `foreground-secondary`）拉开，不靠加粗堆砌。
- 强调色出现在三处：选中态、分组标题左侧 3×12 短标记、主操作按钮。
- 数值统一 `tabular-nums`，避免计数跳动。

### 4.3 布局尺寸（源码事实）

| 区域                    | 尺寸                                                 |
| ----------------------- | ---------------------------------------------------- |
| 顶栏 Header             | 高 64（`h-16`），右内边距 20，底部 1px 浅边框        |
| 内容区                  | `h-[calc(100vh_-_64px)]`                             |
| 左栏（展开/收起）       | `w-[20%] min-w-[310px]!` / `w-[40px]! min-w-[40px]!` |
| 右栏                    | 17%（`size="17" minSize="17" maxSize="40"`）         |
| 左栏图标页签            | 40×40，圆角 `16px 0 0 16px`                          |
| 面板头 PanelHeader      | 高 42                                                |
| 面板工具栏 PanelToolbar | 最小高 42                                            |
| 一级页签项 / 二级页签项 | 28 / 26                                              |
| 组件方块                | 高 34                                                |
| 树节点 / 折叠头         | 32 / 36                                              |
| 画布工具栏              | 高 40                                                |

### 4.4 面板三段式骨架

每个业务面板统一为：

```
固定头（PanelHeader / PanelToolbar / 分段页签）
唯一滚动区（ElScrollbar class="flex-1 min-h-0"）
可选固定底（批量操作行，border-t）
```

**不允许整面板滚动**：滚动只发生在中段，头和底始终可见。

---

## 5. 组件模式

### 5.1 分段控件（页签）

两级规格都在 skin 文件里，业务侧只挂类名：

| 类名                  | 用途           | nav                  | item                          |
| --------------------- | -------------- | -------------------- | ----------------------------- |
| `editor-panel-tabs`   | 右栏一级页签   | padding 3 / radius 9 | 高 28、radius 7、padding 0 14 |
| `editor-segment-tabs` | 面板内二级页签 | padding 2 / radius 8 | 高 26、radius 6、padding 0 12 |

共同点：隐藏 `active-bar`，nav 居中、浅灰底 + 1px 浅边框；active = 白底 + 强调色文字 + 600 字重 + 浅阴影；hover 只改文字色。

### 5.2 图标按钮

复用 `@free-code/ui` 的 `IconButton` / `ToolButton`（共享包内实现，不迁移）：默认 28×28、透明底、次要色；hover 浅底、active 加深、focus-visible 主色轮廓、disabled 降透明 + `cursor-not-allowed`。

### 5.3 列表行

`DataItemRender` 是变量 / 字典 / 数据源三个列表的共用行：

```
group relative flex items-center gap-2 px-2.5 py-2
border border-border-light rounded-lg bg-background-white
hover:border-[色 mix 主色 35%] hover:bg-background-subtle
```

- 名称 13px，悬停变主色；备注 12px 次要色；两者都 ellipsis + `title`。
- 右侧操作区绝对定位 + 渐变遮罩，`opacity-0 group-hover:opacity-100`，只有按钮本身可点。

### 5.4 空状态 / 弹窗 / 徽标

- 空状态：`PanelEmpty`（icon 胶囊 36×36、标题 12/600、提示 12px 次要色、最大宽 220）。
- 弹窗：`@free-code/ui` 的 `Dialog`，radius 10、1px 边框、padding 20、标题 18/600、footer 上边框。
- 徽标：计数用 `font-semibold tabular-nums`；类型 chip 用主色 10% 混合底 + `font-mono`；警告 chip 用 warning 14% 底 + `before:` 圆点。

---

## 6. 交互状态规范

| 状态           | 约定                                                                | 典型类                                                                 |
| -------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| hover          | 中性浅底；需要强调时加主色混合描边 / token-sm 阴影 / 上浮 1px       | `hover:bg-background-hover`、`hover:-translate-y-px`                   |
| active（按下） | 加深底色；上浮元素回正                                              | `active:bg-background-active`、`active:translate-y-0`                  |
| selected       | 白底卡片浮起 + 主色文字 + 1~~2px 浅阴影；或主色 10~~16% 混合底      | `bg-background-white text-primary shadow-[0_1px_2px_rgba(0,0,0,0.08)]` |
| focus-visible  | 2px 主色 outline + 1~2px offset                                     | `focus-visible:outline-2 focus-visible:outline-offset-1`               |
| disabled       | 透明底 + `foreground-disabled` + `cursor-not-allowed`；方块另降透明 | `disabled:opacity-45 disabled:cursor-not-allowed`                      |
| 拖拽中         | 被拖行整体 `opacity: 0.4`；把手 `cursor-grab` / 按下 `grabbing`     | 内联 `style={{ opacity: isDragging ? 0.4 : 1 }}`                       |

约定：**选中态是"白卡片浮起"，不是大色块**；hover 只做微调，不做位移超过 1px。

---

## 7. Element Plus 适配层

### 7.1 为什么是普通 CSS

- 覆盖对象全是第三方内部节点（`.el-tabs__*` / `.el-collapse__*` / `.el-tree-node__*`）；
- Tailwind utilities 在 `@layer utilities`，而 EP 样式未分层 —— **未分层规则无条件压过分层规则**，写成 utility 必须逐条加 `!`；
- 任意变体（`[&_.el-tabs__item]`）还要转义 EP 类名里的双下划线。

因此：**自绘元素用 Tailwind；EP 内部覆盖集中写在 `element-plus-skin.css`，不进入任何 `@layer`**，与 EP 同层，靠选择器优先级生效。

### 7.2 命名空间

| 作用域类              | 覆盖内容                                                                  |
| --------------------- | ------------------------------------------------------------------------- |
| `editor-left-rail`    | 左栏图标式 Tabs 的全部内部节点（header / nav / item / content）           |
| `editor-panel-tabs`   | 右栏一级分段页签                                                          |
| `editor-segment-tabs` | 面板内二级分段页签                                                        |
| `editor-surface`      | 面板内 EP 通用口径：tabs / collapse / tree / form / descriptions / button |
| `editor-width-input`  | `ElInputNumber` 加减按钮宽度与 `el-input__wrapper` 内边距                 |
| `editor-ai-dialog`    | AI 弹框头部边框、滚动条留白                                               |

类名字符串由 `views/editor/styles/editorUi.ts` 导出（`leftRailClass` / `panelTabsClass` / …），业务处只拼字符串，不重复写覆盖。

### 7.3 优先级三条经验

1. **优先用直接子代选择器**（`> .el-tabs__header`），避免命中嵌套的二级 Tabs。
2. **和 EP 同权重时要主动加一层**：EP 的 `.el-tabs--left .el-tabs__item.is-left`（0,3,0）带着 `justify-content: flex-end`，与 `.editor-left-rail .el-tabs__item.is-left` 打平，谁后加载谁生效 —— 改成 `.editor-left-rail > .el-tabs__header .el-tabs__item.is-left` 才稳定。
3. **能换外壳就换外壳**：顶栏用原生 `<header>` 而不是 `ElHeader`，避免为了 60px 高 / 20px 内边距写 `!`。

---

## 8. class 的组织约定

1. **文件顶部常量**：`const tileClass = '...'`、`const headerClass = '...'`；跨文件复用的放 `styles.ts` / `editorUi.ts`。
2. **条件拼接只用 `cn()`**：`cn(base, active && activeClass)`。
3. **长串用数组 + `.join(' ')`** 保留逐行可读性（如 `EffectConfig` 的卡片头）。
4. **类名必须是完整字面量**，禁止模板拼接。
5. **动态尺寸走内联 `style`**（画布宽度、选中框位置、拖拽透明度）。

### `!` 的使用边界

`!` 不是"不生效就加"，而是"未分层第三方默认值 vs 分层 utility"的针对性手段：

- ✅ EP 外层尺寸 / 间距：`w-19.5!`、`mb-2!`、`w-auto!`；
- ✅ 布局容器被第三方注入的尺寸：splitpanes `w-[40px]!`；
- ⚠️ EP 内部节点不要硬写 `[&_.el-...]:...!`，放进 skin 文件；
- ⚠️ 能用原生元素替换带默认值的 EP 外壳时，优先换外壳。

---

## 9. 迁移步骤（可复用 checklist）

1. 接入 `@tailwindcss/vite`，建 `style/tailwind.css`：layer 顺序 → normalize 进 base → theme/utilities → `@source` → `@theme` token → 三个 `flex-*` utility。
2. 加 `utils/cn.ts`。
3. 建 `style/element-plus-skin.css`：先梳理 EP 全局覆盖点，按作用域命名，不建 `@layer`。
4. `main.ts`：tailwind → skin → 业务样式；**移除未分层的 reset 直接 import**（normalize / reset.scss 要么进 base 层，要么删掉）。
5. 从外壳往下迁移：Header → 主区 → 面板容器 → 面板内列表 / 表单 / 弹窗。
6. 删除 `css()` 调用与 Emotion 依赖；`grep -rn "@emotion" src` 必须为零。
7. 用运行时数据决定的样式改内联 `style`，不要为了"统一"硬塞 Tailwind。
8. 验证：`typecheck` → `build` → 产物 CSS 抽查（见 §10）。

---

## 10. 验证

当前没有自动化样式校验，流程是：

1. `pnpm --filter <app> typecheck`；
2. `pnpm --filter <app> build`；
3. 抽查产物 CSS：`@layer` 顺序正确、normalize 在 `base` 内、易错 utility 已生成（important 后缀、`calc` 空格、任意值、`before:content`、`group-hover`）；
4. 人工目检：浅色 / 深色各过一遍顶栏、左右面板、弹窗。

---

## 11. 已踩过的坑（务必先看）

| 坑                                   | 表现                                                            | 处理                                                                     |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------ |
| normalize 未分层                     | 按钮 / 输入框上的 `text-[12px]`、`leading-*` 失效               | `@import 'normalize.css' layer(base)`                                    |
| 业务 reset.scss 未分层               | 同上（admin 的 reset.scss 属于这种情况）                        | 把规则包进 `@layer base { ... }`，或改为分层 import                      |
| EP 同权重选择器                      | 覆盖"有时生效有时不生效"                                        | 加一层选择器（`> .el-tabs__header`）                                     |
| EP 组件自带尺寸                      | `mb-2` 写了没反应                                               | 换外壳，或对**外层**用 `mb-2!`                                           |
| Emotion 与 Tailwind 同权重           | 共享包组件的样式盖住 utility                                    | 共享包内用 Emotion 的属性不要再用 utility 覆盖，改用 props / 内联        |
| `calc` 任意值少空格                  | 生成的 CSS 非法、样式丢失                                       | `h-[calc(100vh_-_64px)]`（`_` 代表空格）                                 |
| 模板字符串拼 utility                 | 样式随机缺失                                                    | 只用完整字面量                                                           |
| 同层 utility 互相覆盖                | 后写的 class 不生效（如 `bg-transparent` 压住 `bg-primary/15`） | 拆成互斥分支 `cn(base, active ? a : b)`，或用 `data-[active=true]:` 变体 |
| splitpanes / 第三方注入 inline style | utility 不生效                                                  | 只有这类场景用 `!`，或改内联 style                                       |

---

## 附录 A：迁移到 `apps/admin` 的落地清单

### A.1 两端的现状差异（迁移前）

| 维度       | editor                              | admin                                                         |
| ---------- | ----------------------------------- | ------------------------------------------------------------- |
| 视图写法   | TSX                                 | 视图全是 TSX，布局层是 Vue SFC + `<style scoped>`             |
| 样式现状   | 已全量 Tailwind                     | 28 个文件、205 处 `css({...})`；布局层 SCSS（sidebar 703 行） |
| reset      | `normalize.css` 已进 `@layer base`  | `reset.scss` 未分层（本次已改）                               |
| EP 覆盖    | `element-plus-skin.css`（普通 CSS） | `style/element-plus.scss` + `sidebar.scss` + `dark.scss`      |
| 语义 token | `@free-code/ui` 运行时注入          | `style/tokens.scss`（`:root` + `html.dark`）                  |
| Tailwind   | 完整 `@theme` + `@source` + `cn()`  | 只有 4 个颜色 token、无 `@source`、无 `cn()`（本次已补齐）    |
| 暗色模式   | `html.dark`                         | `html.dark`（已支持）                                         |

### A.2 基础改造（已完成）

1. `apps/admin/src/style/tailwind.css`：补齐与 editor 相同的 token 词表、`@source '../'`，保留存量类名（`bg-bg_color` 等）与 `navbar-bg-hover`。
2. `apps/admin/src/utils/cn.ts`：与 editor 相同的实现。
3. `apps/admin/src/style/reset.scss`：整份包进 `@layer base`。
4. `main.ts`：`tailwind.css` 提到最前，保证 `@layer theme, base, components, utilities` 先声明。

### A.3 视图转换规则

| Emotion 写法                                                         | 替换为                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------ |
| `css({ display:'flex', flexDirection:'column', gap:'12px' })`        | `flex flex-col gap-3`                                  |
| `css({ background:'var(--background-color)' })`                      | `bg-background`                                        |
| `css({ border:'1px solid var(--border-color)' })`                    | `border border-border-light`（细边框统一用 light）     |
| `css({ borderRadius:'10px' })`                                       | `rounded-lg`（8px token）                              |
| `css({ padding:'20px' })`                                            | `p-5`                                                  |
| `css({ fontSize:'13px', color:'var(--el-text-color-secondary)' })`   | `text-[13px] text-foreground-secondary`                |
| `css({ display:'grid', gridTemplateColumns:'2fr 1fr', gap:'16px' })` | `grid grid-cols-[2fr_1fr] gap-4`                       |
| 条件样式                                                             | `cn(base, condition && variant)`                       |
| 动态颜色 / 尺寸（如按数据取色）                                      | 内联 `style` 对象                                      |
| `:hover` / `&:hover`                                                 | `hover:`；选中 `data-*` 分支用 `cn`                    |
| `@media`                                                             | Tailwind 断点（`sm:` / `md:` / `lg:`），或保留内联判断 |

**共享包组件的特殊规则**：`@free-code/ui` 的 `Page` / `Card` / `Button` / `Dialog` 自带**未分层 Emotion 样式**。给它们传 class 时：

- 目标属性组件自己没设置 → 普通 utility 即可（如 `Card` 没设 `flex-grow`，`flex-1` 生效）；
- 目标属性组件已设置 → 必须加 `!`（如 `Page` 已设 `gap:10px`，覆盖要写 `gap-3!`）；
- 拿不准就加 `!`，并在注释里说明被覆盖的是哪条默认值。

### A.4 Element Plus 覆盖

admin 的 skin 层就是 `apps/admin/src/style/element-plus.scss`（普通 CSS/SCSS，未分层）：

- 业务文件里**不要**新增 `[&_.el-xxx]:...` 任意变体；
- 确需局部覆盖时，在挂载点加语义作用域类（如 `.admin-page-toolbar`），把规则写进 `element-plus.scss`；
- 与 EP 选择器同权重时加一层（参考 §7.3）。

### A.5 视觉对齐（与 editor 同一套语言）

- 字号：正文 / 表格 12–13px；区块标题 15px / 600；统计数字 28px / 600 + `tabular-nums`。
- 表面：`bg-background-white` + `border border-border-light` + `rounded-lg`；静止态不用阴影，悬浮态用 `shadow-token-sm`。
- 状态：hover 浅底、选中主色 10–16% 混合、focus-visible 2px 主色轮廓、disabled 降透明。
- 间距：卡片内边距 20（`p-5`），区块间距 12–16（`gap-3` / `gap-4`）。
- 不改 pure-admin 的三套布局骨架（vertical / horizontal / mix）与路由结构，只收敛表面与状态。

### A.6 分批与验收

1. 基础改造（A.2）；
2. Dashboard、登录页、403/404；
3. 列表页（users / roles / menus / modules / pages / templates / components / dicts / datasources / variables / stylesets / logs）；
4. 各页面的 Form / Detail / Permission 弹窗；
5. 重型页面（`modules/detail.tsx`、`stylesets/components/TokenEditor.tsx`）。

每批完成后：`pnpm --filter admin typecheck` → `pnpm --filter admin build` → 浅色/深色各目检一次。

### A.7 执行记录（2026-10-22）

**范围**：`apps/admin/src/views` 全量视图层。迁移前 26 个文件仍 `import { css } from '@emotion/css'`（Dashboard 已先行转换），迁移后：

```bash
grep -rln "@emotion" apps/admin/src   # 无输出
grep -rn  "css("      apps/admin/src --include=*.tsx --include=*.ts   # 无输出
grep -rn  "\[&_\.el-" apps/admin/src   # 无输出
```

`apps/admin/package.json` 中的 `@emotion/css` 已移除（共享包 `ui` / `components` 各自声明依赖，不受影响）。

**验收结果**：

| 检查                            | 结果                                                                                                                                                             |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter admin typecheck` | 通过（无输出即无错误）                                                                                                                                           |
| `pnpm --filter admin build`     | 通过（23.41s）                                                                                                                                                   |
| 产物 CSS 抽查                   | `@layer` 顺序 theme→base→utilities；reset 在 `base` 内；`gap-3!` / `data-[active=true]` / `min-[900px]` / `[&_textarea]:font-mono!` / `bg-linear-to-br` 均已生成 |
| Prettier                        | 本次改动的 29 个文件全部通过（admin 其余存量文件本就不合规，未顺手格式化）                                                                                       |

**执行中确认的规则（补充到 §8 / §11）**：

1. **`Page` 的 `gap` 必须用 `gap-3!`**：`Page` 的未分层 Emotion 写了 `gap:10px`；共 13 个页面使用该覆盖。
2. **同层 utility 的胜负由生成顺序决定**：`bg-transparent` 会排在 `bg-primary/15` 之后。选中态要么写成互斥分支（`cn(base, active ? activeClass : idleClass)`），要么用 `data-[active=true]:` 属性变体；后者权重更高，`hover:` 组合也稳定。`TokenEditor` 的导航项与 token 卡片采用后者。
3. **EP 外层尺寸优先改根节点 utility + `!`**：`ElInput` 宽度 `w-[210px]!`、`ElColorPicker` 尺寸 `size-7!`、`ElAlert` 间距 `mb-4!`、`ElSelect` 宽度 `w-65!`。这些都不需要写 `.el-*` 内部选择器。
4. **唯一保留的内部节点变体**：`[&_textarea]:font-mono! [&_textarea]:text-xs! [&_textarea]:leading-[1.6]!`（数据源表单的 JSON 文本域）。EP 的 `.el-textarea__inner` 自带 `font-size: inherit` / `line-height: 1.5`，不覆盖就无法等宽；仅此一处，且挂在根节点上。
5. **非标准断点原样保留**：`max-[720px]:` / `max-[900px]:` / `max-[960px]:`，不要为了“标准断点”改掉原来的响应语义。
6. **结构性内联 style 不要动**：`Card padding="20px"`、`PageTabs` 下卡片的 `borderRadius="0 0 10px 10px"` 等由组件 prop 注入的内联样式保留原值，避免为统一圆角破坏拼接。

**未做（有意）**：pure-admin 的三套布局骨架、`theme.scss` 的多配色皮肤、`sidebar.scss` / `dark.scss` 的外壳尺寸均未改动；本次只收敛视图层的表面、字号、间距与状态，避免动到布局模式切换与既有深色主题。

### A.8 第二轮：外壳与通用组件皮肤（2026-10-22）

**背景**：A.7 只完成了「Emotion → Tailwind」的机械迁移，admin 与 editor 的观感差距依旧明显。定位到的具体症状：

- Element Plus 默认 14px 正文字号、5px 圆角；
- 侧栏菜单 50px 行高、选中态整块实心主色；
- 顶栏 48px 图标位 + 灰色投影；
- 标签页 34px 高、14px 字号；
- 内容区 24px 留白、卡片 10px 原角；
- 表格表头/分页脚没有呼吸感；
- 每个列表页都重复一遍「查询条件」标题；弹窗标题 18px。

这些全部落在外壳、EP 默认值和共享组件里，视图层的 Tailwind 类改不到，所以这一轮新增了一层皮肤。

**分层落点**：

| 层                     | 文件                                                                                                  | 内容                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 外壳 + EP 全局         | `apps/admin/src/style/admin-shell.scss`（新增）                                                       | EP 变量、按钮/标签/下拉/分页/表格/弹窗密度、顶栏、内容区、侧栏菜单、折叠态  |
| pure-admin 外壳 SFC    | `lay-navbar` / `lay-notice` / `lay-search` / `lay-content` / `SidebarLogo` / `lay-tag/index.scss`     | 顶栏去掉投影、图标位 32×32、标签页改 26px chip、内容区 20px 留白、logo 收敛 |
| 共享组件（admin 独占） | `packages/plugins/src/vxe-grid/{VxeGridWrap,TableGrid}.tsx`、`packages/ui/src/General/Pagination.tsx` | 表格行高 40、表头 36px / 12px 次要色、分页 28px 按钮                        |
| 页面级                 | `views/{settings,dashboard,login,roles,menus}/index.tsx` + 11 个列表页                                | 页面头、统计卡、登录背板、列表页 `SearchForm` 标题与 `Card padding="16px"`  |

**关键决策**：

1. **为什么单独开 `admin-shell.scss`**：规则必须晚于 `sidebar.scss` 加载（同权重靠顺序取胜），又必须早于 `dark.scss`（深色主题靠 `!important` 变量仍要赢）。`index.scss` 的 `@use` 顺序为 `theme → transition → element-plus → sidebar → admin-shell → dark → tokens`，正好满足；不要把外壳规则写进 `element-plus.scss`。
2. **`@free-code/ui` 的 token 内联在 `<html>` 上**：`themeState.apply()` 写的是内联样式，`:root { --el-font-size-base: 13px }` 压不住，必须 `!important`。这一层同时把 `--el-border-radius-base/small` 收成 6px / 4px。
3. **对抗 `sidebar.scss` 的权重**：它用 `body[layout="vertical"|"horizontal"|"mix"]` 前缀且部分带 `!important`。新规则统一加 `body[layout]` 前缀；只有对方写了 `!important` 的地方（悬浮底色、图标尺寸、折叠态选中底色）才跟 `!important`，其余不加。
4. **折叠态要单独恢复**：`sidebar.scss` 在 `.hideSidebar` 下把选中项底色清空了，本层以同权重 + 后加载补回「主色 10% 混合」并改成 38px 居中方块。
5. **用 `html:not(.dark)` 收边**：顶栏细下边线只在浅色下加，深色保留 `dark.scss` 的辉光，避免双重边框。
6. **列表页头替代重复标题**：`SearchForm` 支持 `title` prop，11 个列表页统一传页面名；`admin-shell.scss` 把 `form` 的首行标题压到 15px/600，并收掉固定的 20px 间距（`gap: 12px` / 列间距 24px）。卡片统一 `padding="16px"`。
7. **共享组件只在「admin 是唯一消费者」时才改**：`Pagination` 与 `VxeGridWrap` 编辑器不用，所以密度调整不会波及 editor；`packages/ui` 的其它组件保持原样。
8. **`lay-tag/index.scss` 追加皮肤块**：该文件通过 `<style scoped>@import` 引入，规则实际全局且注入较晚，追加在文件末尾是最稳的覆盖点。

**验收**：

| 检查                            | 结果                                                                                                |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm --filter admin typecheck` | 通过                                                                                                |
| `pnpm --filter admin build`     | 通过（6103 modules）                                                                                |
| 产物 CSS 抽查                   | `--el-font-size-base:13px!important`、`.max-w-190`、`xl\:grid-cols-6`、`.border-l-\[3px\]` 均已生成 |
| Prettier                        | 新增的 `admin-shell.scss` 已格式化；其余 7 个文件在 HEAD 上本就不合规（未顺手格式化）               |

**未做（下一轮）**：各页面的 Form / Detail 弹窗内部排版、`modules/detail.tsx`、`stylesets/components/TokenEditor.tsx` 尚未做视觉细化；pure-admin 的三套布局骨架与 `dark.scss` 调色板继续不动。

### A.9 第三轮：明暗统一（2026-10-22）

**背景**：A.8 之后浅色已经对齐 editor，但深色仍是一套独立的「深空蓝」调色板：三套 token 互相打架（pure-admin 的 `--pure-theme-*`、Element Plus 的 `--el-*`、`@free-code/ui` 的语义 token），`admin/src/style/tokens.scss` 又用 40 多条 `!important` 把 admin 的 token 反向别名回 EP。结果是浅色好看、深色发蓝发闷，两边同名 token 的取值还不一致。

**做法**：借鉴 shadcn-vue 的结构 —— **一套扁平语义 token、浅深成对、组件只引用 token**。不引入 Reka UI 组件，只借思想。

| 落点                                         | 改动                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/ui/src/Themes/tokenCatalog.ts`     | 唯一色彩来源改为 shadcn 风格的 zinc 灰阶；新增「画布 / 表面 / 次级面」语义与 hover / active / disabled 三档                    |
| `packages/ui/src/Themes/varConfig.ts`        | `--el-bg-color` = 表面、`--el-bg-color-page` = 画布；`--el-fill-color*` 映射到次级面；vxe 表头 / 表尾改次级面                  |
| `apps/admin/src/style/tokens.scss`           | 删掉全部 token 别名与 `!important`，只留 `--background-color-glass` 这种 catalog 之外的派生变量                                |
| `apps/admin/src/style/dark.scss`             | 从约 200 行缩减到一条 ElMessage 投影：外壳 / 页签 / 菜单 / 搜索 / 滚动条全部交给 token                                         |
| `apps/{admin,editor}/src/style/tailwind.css` | `@theme` 补 shadcn 别名（`card` / `popover` / `muted` / `accent` / `input` / `ring`）；base 层补 `color-scheme` 与 `body` 底色 |
| admin 外壳与共享组件                         | 清除所有 `dark:` 变体与写死色（`#fff` / `#1f1f1f` / `#ccc` / `rgb(0 0 0 / 6%)` 等），统一换成 token 或 Tailwind 别名           |

**关键决策**：

1. **`--background-color` 是「表面」不是「画布」**：`packages/ui/src/Card/Card.tsx` 一直拿它当卡片底色，编辑器面板也这么用。画布交给 `--background-color-emphasis`，`--el-bg-color-page` 同步改指它。这样「卡片靠明暗差浮起」在两端一致，不需要阴影。
2. **深色的 `--background-color-subtle` 比表面更亮**（`#232327` > `#18181b`）：次级面在深色里承担栏位、表头、EP hover 底色，若比表面更暗会和画布糊成一片。浅色则相反（`#f4f4f5` < `#ffffff`）。
3. **`tokens.scss` 只能有 catalog 之外的派生值**：token 由 themeState 内联到 `<html>`，普通 `:root` 声明永远输，用 `!important` 反打就是在维护第二份真值。新增颜色必须进 `tokenCatalog`，两端才会同时生效。
4. **`dark.scss` 只保留 EP dark css-vars 的引入 + 一处投影差异**：能靠 token 表达的都不该出现在这里；剩下的规则如果只在深色生效，就要先问「浅色为什么不需要」。
5. **`data-theme` 配色与明暗正交**：`theme.scss` 的 `html[data-theme="light"]` 把 `--pure-theme-*` 映射到 token，其余 7 套 pure-admin 配色各自保留。原来 `html.dark` 里强行把侧栏刷成表面的写法会吞掉用户选的配色，已删除。
6. **`html.dark` 是唯一开关**：admin 由 PureAdmin 切类，editor 由 `useTheme().isDark` 切类，themeState 的 `MutationObserver` 把两边同步到同一个 `apply()`。
7. **`color-scheme` 必须跟着切**：否则深色下的原生滚动条、日期选择器、自动填充仍是浅色。

**验收**：

| 检查                                       | 结果                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `pnpm --filter admin typecheck` / `build`  | 通过                                                                                        |
| `pnpm --filter editor typecheck` / `build` | 通过                                                                                        |
| `grep -rn "dark:" apps/{admin,editor}/src` | 无结果                                                                                      |
| 产物抽查                                   | `themeState` 已打进 bundle（`free-code:theme-tokens`）；`hover:bg-background-hover!` 已生成 |

**未做**：pure-admin 其余 7 套侧栏配色没有逐套复核；富文本 / 图表类组件的画布内配色仍走 ECharts 默认主题。

### A.10 第四轮：侧栏与编辑器的深色收口（2026-10-22）

**背景**：A.9 之后 token 已经统一，但仍有两处"看起来还是旧的"：

1. admin 侧栏仍带着 pure-admin 的多套彩色皮肤（`data-theme` 会持久化上一次选择），设置抽屉里的"主题色"会同时改写 `--el-color-primary`，与 tokenCatalog 抢同一个变量；horizontal 布局、折叠弹层、折叠按钮还留着旧版实心主色块 / 蓝色辉光。
2. editor 深色下左栏、右栏、Header 仍显示旧配色。根因不在 CSS，而在 `themeState` 的持久化：v1 把"整套 token 快照"写进 localStorage，默认值后来升级成 zinc 灰阶，旧快照仍然逐键覆盖，于是所有引用 token 的区域都停在旧色。

**改动**：

| 落点                                                                              | 改动                                                                                                                           |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/ui/src/Themes/themeState.ts`                                            | 存储改为 v2 且**只保存与默认值不同的键**；v1 快照只迁移用户唯一能改的 `--primary-color`，其余回到 catalog 新默认值             |
| `apps/admin/src/layout/hooks/useDataThemeChange.ts`                               | 删除 8 套侧栏配色与 `setEpThemeColor`；`data-theme` 固定为 `light`，主色完全交给 themeState                                    |
| `apps/admin/src/style/theme.scss`                                                 | 只保留一组 `--pure-theme-* → 语义 token` 映射，删除其余 7 套硬编码调色板                                                       |
| `apps/admin/src/style/admin-shell.scss`                                           | 侧栏 / logo / horizontal 头部统一表面色 + 细边框；折叠弹层改卡片（表面 + 圆角 + 轻投影）；所有布局下停用旧版 `::before` 主色块 |
| `apps/admin/src/style/index.scss`                                                 | 删除 `--pure-theme-*` 的旧兜底值（`none` / `initial`），避免覆盖 token 映射                                                    |
| `lay-setting/index.vue`                                                           | 移除"主题色"选色区；导航模式缩略图改用 token，跟随明暗                                                                         |
| `apps/admin/src/layout/components/lay-sidebar/components/SidebarLeftCollapse.vue` | 去掉主色辉光，改为细上边线 + token 悬浮                                                                                        |
| `packages/ui/src/Dialog/Dialog.tsx`                                               | 弹窗表面 / 标题 / 关闭按钮 / 底部边框全部走 token，修正不存在的 `--foreground-color-black`                                     |
| `packages/ui/src/{CodeEditor,JsonViewer}`                                         | 悬浮展开按钮由写死的 `#409eff` 改为主色 token                                                                                  |

**关键决策**：

1. **侧栏不再提供多配色**：shadcn 的思路是"一套中性色 + 一个强调色"，多套侧栏皮肤既破坏统一，也会反向改写 EP 主色。要换色只改 `tokenCatalog` 的 `--primary-color`。
2. **默认值只能来自代码**：本地存储只放"用户改过的键"，否则每次调色板升级都要用户手动"恢复默认"才能看到。
3. **旧快照按能力迁移**：界面上唯一可改的是主题色，所以 v1 只迁移 `--primary-color`；背景/文字/边框等一律以新版 catalog 为准。
