# Admin 整体改造技术方案（对齐 pure-admin-thin + Tailwind v4）

> 状态：**待审查**（本文档由 Claude Code 起草，供 review 后进入实施）
> 适用范围：`apps/admin`（Vue3 + TSX 非 SFC + Element Plus + Pinia + vue-router 5.2 + vxe-table）
> 外部依据：pure-admin-thin **v6.2.0**（`github.com/pure-admin/pure-admin-thin`，已远程核实其 `package.json` / `vite.config.ts` / `src/main.ts` / `src/style/tailwind.css`）

---

## 1. 背景与目标

当前 `apps/admin` 是精简自研管理端：有侧边栏 + 简化顶栏 + 静态路由 + 路由守卫 + 菜单权限过滤 + 主题切换，但相比 pure-admin-thin 缺了若干「标准件」，整体观感简陋。

**目标**：
1. **架构对齐 pure-admin-thin** —— 采用其布局与体验体系（多页签 / 面包屑 / 折叠 / 按钮级权限 / 动态菜单 / 404），但**用仓库既有 TSX + `@free-code/*` 约定自研实现**，不引入 `.vue` SFC、不引入 `@pureadmin/*` 依赖。
2. **引入 Tailwind CSS v4** —— 版本与 pure-admin-thin 完全一致（`tailwindcss@^4.1.16` + `@tailwindcss/vite@^4.1.16`），作为壳层/通用原子样式的主力。
3. **业务零破坏** —— 8 个业务页、`src/api/*`、`packages/store`、主题体系、vxe-grid 表格封装全部保留不动。

---

## 2. 现状盘点与差距

### 2.1 现状（已逐文件核实）

| 模块 | 现状 |
| --- | --- |
| 布局 | `layout/index.tsx`：`ElContainer` 三段式（`ElAside` 220px 固定 + `ElHeader` 简化顶栏 + `ElMain` 内 `<RouterView v-slots>`）。顶栏左侧 `route.meta.title`，右侧 `ThemesPopover` + 用户下拉（仅退出登录） |
| 菜单 | **手写数组** `constants/menu.ts` 的 `MENU`（7 项，扁平，图标 `@element-plus/icons-vue`），layout 里 `MENU.filter(m => userStore.hasPermission(m.code))` 渲染 |
| 路由 | `router/modules/admin.ts` 手写 `RouteRecordRaw[]`（登录 + `/` layout 容器 + 8 子路由 + `/403`），`modules/index.ts` 用 `import.meta.glob('./*.ts')` 聚合；守卫在 `router/index.ts`（白名单 / 登录态反查 / `meta.menuCode` 权限拦截 → `/403`） |
| 权限 | `packages/store/src/modules/user.ts` 存扁平 `permissions: string[]`（menu code），`hasPermission` 支持 `'*'` 与点分前缀。**无按钮级 v-auth 指令** |
| 主题 | `@free-code/ui/src/Themes`：`useTheme` 单例 + `useDark` + localStorage + `apply()` 写 CSS 变量（`adaptElementPlus` / `adaptVxe` / `layoutVars`）。admin 于 `main.ts` 模块导入即生效，`ThemesPopover` 在顶栏 |
| 表格 | `@free-code/plugins/vxe-grid`（`VxeGridWrap` / `TableGrid` / `ITableColumn`），admin 5 个列表页统一使用 |
| 图标 | `@element-plus/icons-vue`（菜单/页面按钮） |

### 2.2 与 pure-admin-thin 的差距清单

| 能力 | pure-admin-thin | 当前 admin |
| --- | --- | --- |
| 多页签 TabsView（keep-alive + 右键菜单） | ✅ | ❌ |
| 面包屑 | ✅ | ❌ |
| 侧边栏折叠 | ✅ | ❌ |
| 全屏切换 | ✅ | ❌ |
| 按钮级权限指令 `v-auth` / `v-auth-all` | ✅ | ❌ |
| 菜单由路由 meta 自动生成（多级） | ✅ | ❌（手写扁平 `MENU`） |
| 404 兜底页 | ✅ | ❌（仅 403，无 catch-all） |
| NProgress 顶部进度条 | ✅（`nprogress`） | ❌ |
| Tailwind v4 | ✅（`^4.1.16`） | ❌ |
| i18n | ✅（vue-i18n） | ❌（本轮**不引入**，见 §9） |

---

## 3. 技术路线与决策

| 决策点 | 结论 | 理由 |
| --- | --- | --- |
| 代码引入方式 | **TSX 架构对齐**：不搬 `.vue` 源码、不装 `@pureadmin/*`，用 JSX/TSX 自研实现其架构与功能 | 延续仓库「非 SFC」约定（CLAUDE.md）；避免 SFC 与 TSX 两套写法割裂；避免其专属依赖（`@pureadmin/theme`/`@pureadmin/utils`/`mitt`/`@vueuse/motion` 等）污染；现有主题与 vxe-grid 可直接复用 |
| 样式体系 | **Tailwind CSS v4**，版本对齐 pure-admin-thin：`tailwindcss@^4.1.16` + `@tailwindcss/vite@^4.1.16` | 用户指定「用 pure-admin-thin 的版本」；v4 是 CSS-first、vite 插件方式、按需扫描，与 emotion CSS-in-JS 并存无冲突 |
| 主题 | 沿用 `@free-code/ui/src/Themes`（运行时 CSS 变量） | 共享包，editor/renderer 同用，功能等价（dark + 主色） |
| 路由版本 | 沿用本仓库 vue-router 5.2 | 不因 pure-admin-thin（router 4）降级；5.2 的 slot/VNode 形态已核实并适配 |
| 权限模型 | 沿用扁平 `menuCodes` + 点分前缀 | 已闭环（seed / roles 页授权树 / `hasPermission`），v-auth 复用同一模型零成本 |
| 页签/折叠 store 归属 | **新建 `apps/admin/src/stores/`** | 页签/keep-alive/折叠是 admin 壳专属 UI 态，不放 `packages/store`（避免污染共享包、耦合 router） |

---

## 4. 目标目录结构

```
apps/admin/src/
├── App.tsx                     不动（仍为 ElConfigProvider + 裸 RouterView）
├── main.ts                     ~ 注册 v-auth/v-auth-all 指令、导入 tailwind.css、接入 pinia 单例
├── api/                        完全不动
├── constants/
│   └── menu.ts                 ~ 删除 MENU（侧栏不再消费），保留 MENU_TREE（roles 授权树唯一使用方）
├── stores/                     【新增】admin 壳专属 UI 状态
│   ├── index.ts                + pinia 单例（供守卫/指令在 setup 外使用）+ 重导出
│   ├── app.ts                  + 壳状态：isCollapse（可持久化 localStorage）
│   └── tabs.ts                 + 页签核心：tabs / affixTabs / keepAliveInclude + open/close/closeOthers/closeAll/refresh
├── layout/
│   ├── index.tsx               ~ 重组为壳：Sidebar + (Navbar + TabsBar + AppMain)
│   └── components/             【新增】
│       ├── Sidebar.tsx         + 左侧栏：logo + ElMenu + 递归菜单 + collapse 联动
│       ├── SidebarItem.tsx     + 递归渲染 ElMenuItem / ElSubMenu
│       ├── Navbar.tsx          + 顶栏：折叠按钮/面包屑/全屏/ThemesPopover/用户下拉
│       ├── Breadcrumb.tsx      + 面包屑：菜单树祖先链
│       ├── TabsBar.tsx         + 多页签栏：横向滚动 + affix + 右键菜单触发
│       ├── TabsContextMenu.tsx + 页签右键菜单（刷新/关闭/关闭其他/关闭全部）
│       └── AppMain.tsx         + 主区：KeepAlive(include) + RouterView（keep-alive 唯一挂点）
├── router/
│   ├── index.ts                ~ 守卫补 progress；afterEach 同步页签与 keepAlive include
│   ├── menu.ts                 + 路由→菜单树（递归 + 路径前缀分组 + menuCode 过滤）+ 面包屑祖先查找
│   └── modules/
│       ├── index.ts            ~ 聚合处补「catch-all 排最后」防御性排序
│       └── admin.ts            ~ meta 补全 icon/order/keepAlive/affix/hidden；末尾追加 /404 与 catch-all
├── directives/
│   ├── index.ts                + 汇总注册 v-auth / v-auth-all
│   └── auth.ts                 + 权限指令实现（mounted 校验 userStore.hasPermission）
├── utils/
│   ├── open.ts                 不动
│   └── progress.ts             + 轻量顶部进度条（约 40 行，零新依赖）
├── style/
│   └── tailwind.css            【新增】`@import "tailwindcss";`（v4 CSS-first）
└── views/
    ├── error/404.tsx           【新增】404 页（壳内展示，风格对齐 forbidden）
    └── ...                     其余全部不动
```

> `App.tsx` 保持零改动：keep-alive 只挂在 `AppMain` 的布局级 `RouterView`，作用域天然只覆盖布局子路由（登录页不会进 include）。

---

## 5. 关键模块设计

### 5.1 壳布局拆分（layout/index.tsx → 4 子件）

`layout/index.tsx` 只做组合：

```tsx
<ElContainer class={css({ height: '100vh' })}>
  <Sidebar />
  <ElContainer>
    <Navbar />
    <TabsBar />
    <AppMain />
  </ElContainer>
</ElContainer>
```

- `Sidebar`：`ElAside` 宽度由 `appStore.isCollapse ? '64px' : '220px'`，`transition: width .28s`；`ElMenu collapse` + `default-active={route.path}` + `unique-opened`；菜单数据来自 `router/menu.ts` 的 `buildMenu()`（见 §5.2）。
- `Navbar`：左折叠按钮（`Fold`/`Expand`），中 `Breadcrumb`，右 `useFullscreen()`（`@vueuse/core` 14 已装）+ `ThemesPopover` + 用户下拉（保留现有退出逻辑）。
- `AppMain`：`ElMain` 内 `<RouterView v-slots={{ default: ({ Component }) => <KeepAlive include={tabsStore.keepAliveInclude}><Component /></KeepAlive> }}>`。vue-router 5.2 slot 传入的 `Component` 是 **VNode**，`<Component />` 沿用现有 clone 渲染写法即可。

### 5.2 菜单从路由生成 + 面包屑（router/menu.ts）

**决策：保留扁平路由表 + 路径前缀分组，不重构为真嵌套路由。** 理由：列表页保持零改动、路由 `name`（页签/keep-alive key）零变更；菜单层级/面包屑由生成器从 `path` 前缀推导。

- **收集**：遍历聚合后的 `routes`，只纳入布局内、有 `meta.title`、非 `meta.hidden` 的路由（login/403/404 天然排除）。
- **过滤**：`userStore.hasPermission(meta.menuCode)`；无 `menuCode` 视为公共。
- **前缀分组**：`A.path === B.path 的前缀 && B.path.startsWith(A.path + '/')` → B 挂为 A 的 children（`pages` → `pages/trash` 天然命中）；可选 `meta.parent` 显式兜底。
- **排序**：同层按 `meta.order ?? 0` 稳定排序。
- **面包屑**：`findMenuChain(path)` 返回 `[根…当前]` 标题链，供 `Breadcrumb` 消费——**不依赖 `route.matched`**（其只含 `[layout, 当前]`，表达不了「页面管理/回收站」二级）。
- **双源收敛**：删除 `constants/menu.ts` 的 `MENU`（侧栏不再消费）；`MENU_TREE` 保留（`roles/components/MenuPermissionDialog.tsx` 唯一使用方）。

### 5.3 多页签 TabsView + keep-alive（stores/tabs.ts + TabsBar + 守卫）

- **include 按组件 name**：vue-router 5 的 `KeepAlive include` 匹配**组件 name**（已核实 8 业务页组件 name 与路由 name 不一致，如 `PageManage` vs `pages`）。因此在 `router.afterEach` 中从 `to.matched` 解析真实组件并写入：

```ts
router.afterEach((to) => {
  const comp = to.matched.flatMap((r) => Object.values(r.components ?? {})).find(Boolean);
  tabsStore.syncTab({
    name: to.name, fullPath: to.fullPath,
    title: to.meta.title, icon: to.meta.icon,
    affix: to.meta.affix, keepAlive: to.meta.keepAlive !== false,
    componentName: comp?.name ?? to.name,
  });
});
```

- **关闭页签 = 从 include 移除 → KeepAlive prune → 缓存实例自动卸载**（Vue 3 `pruneCacheEntry`），无需自维护 cache Map（对比 pure-admin 的 `UseCachedComponent`，更少代码、行为原生）。
- **动作**：`open`（affix 常驻 / name 去重）；`close`（激活页签先跳「右邻优先否则左邻」，无邻居回 affix dashboard）；`closeOthers/closeAll`（保 affix）；`refresh`（`delKeepAlive → nextTick → addKeepAlive` 强制重挂载）。
- `TabsBar`：横向滚动容器 + affix 钉左端 + `onContextmenu.prevent` 弹 `TabsContextMenu`（自定义深色小菜单，`top/left` 由事件坐标定）；激活态用 `--el-color-primary`；高度用 `var(--app-tabs-header-height)`。

### 5.4 按钮级权限 v-auth / v-auth-all（directives/auth.ts）

```ts
import type { Directive } from 'vue';
import { useUserStore } from '@free-code/store';
import { pinia } from '@/stores';   // 模块级 pinia 单例

const check = (codes: string | string[], all: boolean) => {
  const store = useUserStore(pinia);
  const list = Array.isArray(codes) ? codes : [codes];
  return list.length === 0 || (all ? list.every((c) => store.hasPermission(c)) : list.some((c) => store.hasPermission(c)));
};

export const auth: Directive<HTMLElement, string | string[]> = {
  mounted(el, binding) { if (!check(binding.value, false)) el.parentNode?.removeChild(el); },
  updated(el, binding) { if (!check(binding.value, false) && el.parentNode) el.parentNode?.removeChild(el); },
};
// v-auth-all 同构，all=true（"与"语义）
```

- 语义：`v-auth="'pages.trash'"` 单点；`v-auth="['a','b']"` 或；`v-auth-all="['a','b']"` 与；空值放行。
- `main.ts` 注册 `app.directive('auth', auth).directive('auth-all', authAll)`。

### 5.5 404 兜底与路由守卫（router/modules/admin.ts + router/index.ts）

在 `admin.ts` 布局 children **末尾**追加（规避 glob 顺序问题）：

```ts
{ path: '/403', name: 'forbidden', component: () => import('@/views/forbidden'), meta: { title: '无权限', hidden: true } },
{ path: '/404', name: 'not-found-page', component: () => import('@/views/error/404'), meta: { title: '404', hidden: true } },
{ path: '/:pathMatch(.*)*', name: 'not-found', redirect: '/404', meta: { hidden: true } },
```

守卫：**保留现有 menuCode 拦截**（`to.meta.menuCode` → /403）不动；404/403 无 menuCode 天然放行。`modules/index.ts` 补「catch-all 排最后」防御性排序（防未来拆 `modules/404.ts` 字母序提前注册）。

### 5.6 侧边栏折叠（stores/app.ts + Sidebar）

- `appStore.isCollapse`（可 `localStorage` 持久化 `'free-code:admin-collapsed'`）。
- `ElAside :width="isCollapse ? '64px' : '220px'"` + `transition: width .28s`；`ElMenu :collapse="isCollapse"`（折叠自动 tooltip）。
- 刷新恢复展开路径：`default-openeds` 由当前 `route.path` 前缀派生。

### 5.7 主题接入（Themes 复用 + layoutVars 消费）

- `ThemesPopover` 原样迁入 `Navbar`（深导入 `@free-code/ui/src/Themes`），主题机制完全不动。
- 壳组件一律用语义变量：`--app-tabs-header-height`（已有 56px，TabsBar 高）、`--app-container-padding`（已有，AppMain padding）。
- `packages/ui/src/Themes/varConfig.ts` 的 `layoutVars` **唯一跨包改动**：新增 `--app-aside-width: '220px'`、`--app-aside-collapsed-width: '64px'`，折叠宽度切换改这两个变量，消灭 `64px/220px` 字面量散落。

### 5.8 体验件：进度条 / 全屏 / 404 页

- `utils/progress.ts`：轻量顶部进度条（约 40 行，`fixed top:0 height:2px`，色取 `var(--el-color-primary)`，`start()/done()`），零新依赖；`router.beforeEach` 在现有逻辑前 `start()`，`afterEach` `done()`，redirect 分支也 `done()` 防卡条。若倾向成熟方案可换 `nprogress`（catalog 无此依赖，需新增）。
- 全屏：`Navbar` 用 `useFullscreen()`（`@vueuse/core` 已装）。
- 404：`views/error/404.tsx` 用 `ElResult` + 返回首页，风格对齐 forbidden。

---

## 6. Tailwind v4 接入（对齐 pure-admin-thin 的核实结论）

| 项 | 内容 |
| --- | --- |
| 依赖版本 | `tailwindcss@^4.1.16`、`@tailwindcss/vite@^4.1.16`（**与 pure-admin-thin v6.2.0 完全一致**，建议进 `pnpm-workspace.yaml` catalog） |
| 入口文件 | 新建 `apps/admin/src/style/tailwind.css`：`@import "tailwindcss";`（v4 CSS-first，无需 `tailwind.config.js`；可按需 `@theme`/`@utility` 扩展） |
| 导入位置 | `main.ts` 顶部 `import './style/tailwind.css'`（仿 pure-admin-thin 注释：防 hmr 慢），**先于 Element Plus 样式** |
| Vite 插件 | `apps/admin/vite.config.ts` 调 `createViteConfig` 的 plugins 数组追加 `tailwindcss()`（来自 `@tailwindcss/vite`） |
| 兼容性核实 | 共享 `packages/internal/vite-config/index.ts` 的 scss `additionalData` **只作用于 scss**，`.css` 文件不受影响；admin plugins 是后置合并，零冲突 |
| 用法约定 | 壳层/通用原子样式用 **Tailwind 工具类**（字符串类名）；组件内聚/动态样式继续用 **emotion `css()` + 现有 `cs`**（两套并存，不互相替换） |

**preflight 风险**：Tailwind v4 自带 CSS reset（`button`/`input` 等全局重置）会对 Element Plus 生效。保持「tailwind.css 先于 element 样式」导入顺序（pure-admin-thin 即如此），element-plus 具体类选择器（`.el-button` 等）优先级更高可覆盖。若个别组件仍被重置干扰，再按需在 `@theme`/`@layer` 内微调。列入 §10 验证点。

---

## 7. 改动清单

| 操作 | 文件 | 说明 |
| --- | --- | --- |
| 新增 | `stores/index.ts`、`stores/app.ts`、`stores/tabs.ts` | pinia 单例 + 壳状态 + 页签 |
| 新增 | `router/menu.ts` | 菜单树生成 + 面包屑链 |
| 新增 | `directives/index.ts`、`directives/auth.ts` | v-auth / v-auth-all |
| 新增 | `utils/progress.ts` | 轻量进度条 |
| 新增 | `layout/components/`（7 个文件） | Sidebar/SidebarItem/Navbar/Breadcrumb/TabsBar/TabsContextMenu/AppMain |
| 新增 | `views/error/404.tsx` | 404 页 |
| 新增 | `style/tailwind.css` | `@import "tailwindcss"` |
| 修改 | `layout/index.tsx` | 拆为 4 子件 |
| 修改 | `router/modules/admin.ts` | meta 补全（icon/order/keepAlive/affix/hidden）+ 追加 404/catch-all |
| 修改 | `router/modules/index.ts` | catch-all 排最后防御排序 |
| 修改 | `router/index.ts` | progress + afterEach 页签/include 同步 |
| 修改 | `main.ts` | 注册指令 + 导入 tailwind.css |
| 修改 | `constants/menu.ts` | 删 MENU，留 MENU_TREE |
| 修改 | `package.json` | devDeps 加 tailwindcss + @tailwindcss/vite（v4.1.16，建议进 catalog） |
| 修改 | `vite.config.ts` | plugins 追加 `tailwindcss()` |
| 修改 | `packages/ui/src/Themes/varConfig.ts` | layoutVars 补 `--app-aside-width/--app-aside-collapsed-width`（唯一跨包改动） |
| 不动 | `App.tsx`、`api/**`、`utils/open.ts`、`views/**`（除新增 404）、`packages/store/**`、`@free-code/plugins/vxe-grid`、`@free-code/ui/src/Themes`（除 varConfig 一行） | 业务/API/store/表格零改动 |

---

## 8. 实施阶段拆分

每阶段可独立验证、独立提交。

- **阶段 1：壳 + 菜单 + 折叠** — `stores/index.ts`+`stores/app.ts`；拆 `layout` → Sidebar/Navbar/AppMain；`router/menu.ts`；`admin.ts` 补 icon/order/hidden；删 `MENU`。验证：侧栏 7 项（普通账号少 4 项）含「页面管理→回收站」二级；折叠 220↔64 动画；跳转正常。
- **阶段 2：面包屑 + 页签 + keep-alive** — `Breadcrumb.tsx`/`TabsBar.tsx`/`TabsContextMenu.tsx`/`AppMain.tsx`/`stores/tabs.ts`；`afterEach` 同步；`admin.ts` 补 keepAlive/affix（dashboard affix）。验证：页签累积/跳转/关闭邻位/右键四操作/keep-alive 状态保留/关签释放缓存。
- **阶段 3：v-auth + 404 + 进度条 + 全屏** — `directives/`、`utils/progress.ts`、`views/error/404.tsx`；`admin.ts` 追加 404/catch-all；Navbar 全屏。验证：v-auth 普通账号隐藏、`/xxx` → 404、user 账号直访 `/admin/users` → 403、进度条、全屏。
- **阶段 4：Tailwind + 打磨/收敛** — 装依赖 + `tailwind.css` + vite 插件 + main.ts 导入；`varConfig.ts` 补折叠宽度变量；`admin.ts` 全量 meta 补 order；壳样式用 Tailwind 工具类重构；`pnpm typecheck --filter=admin` 全绿 + lint。

> Tailwind 依赖也可在阶段 1 前置安装（壳组件即时用上），按实际节奏调整。

---

## 9. 风险与取舍

1. **keep-alive 与 vue-router 5 联动坑**：include 匹配的是**组件 name** 而非路由 name → afterEach 解析 resolved 组件名；`Component` 是 VNode（已核实 5.2 源码）→ 沿用 `<Component />` clone 渲染。关闭页签靠 include prune 原生释放，不手写 cache。
2. **双源收敛**：菜单/面包屑/权限全部以「路由 meta + `userStore.permissions`」为单一数据源；`MENU_TREE` 保留仅服务 roles 授权树（有独立消费方）。
3. **catch-all 顺序**：放 `admin.ts` 布局 children 末尾（同数组内顺序可控）+ `modules/index.ts` 防御排序，规避 `import.meta.glob` 字母序问题。
4. **权限模型够用性**：扁平 `menuCodes` + 点分前缀已覆盖「`pages` 覆盖 `pages.trash`」与 `*` 超管；v-auth 复用零成本。**不足**：无独立按钮级权限点（如 `pages:create`）、不区分「菜单可见」与「操作可执行」——已预留扩展点：`hasPermission` 点分前缀天然支持 `pages:create`，未来只需在 roles/seed 加权限点配对，**本轮不动后端与 seed**。
5. **vxe-grid 在 keep-alive 下**：业务页 `onMounted` 加载数据，切回页签保留旧查询态（期望行为）；若出现 ResizeObserver 尺寸错位，用页签「刷新」或后续补 `onActivated`。
6. **页签 key 用 route.name**：当前 8 页无同路由多实例需求；未来若出现动态详情页（同组件多实例），key 换 `fullPath`（tabs store 已留该字段）。
7. **i18n 本轮不引入**：全仓库硬编码中文；菜单/面包屑/页签全部消费 `meta.title` 单点，未来改为 key + 全局解析即可，壳层无需再改。
8. **Tailwind preflight**：见 §6；若与 Element Plus 冲突按需在 `@theme`/`@layer` 微调。
9. **历史模式部署**：`createWebHistory` 部署需服务端 fallback 到 `index.html`（vite dev 已内置），部署文档注明。
10. **Vite 版本兼容**：`@tailwindcss/vite@4` 支持 Vite ^5/^6/^7，本仓库版本需在阶段 4 确认（若 <5 需先升 Vite）。

---

## 10. 验证清单

环境：`pnpm dev:mock` + `pnpm dev:admin`（admin 9539 / mock 4000）。

1. 登录 `admin/admin123`：dashboard 固定页签（affix）常驻、侧栏 7 项含「页面管理→回收站」二级；普通账号 `user/user123`：侧栏仅 4 项、直访 `/admin/users` → 403。
2. 折叠按钮：220↔64 过渡、折叠后子菜单 tooltip、刷新后保持展开路径。
3. 逐个访问 8 页：页签累积、点击跳转、激活高亮；`pages` 筛选后切走再切回，筛选态保留（keep-alive）。
4. 右键菜单：刷新/关闭/关闭其他/关闭全部（保 affix）；关闭激活页签激活右/左邻位；只剩非 affix 时关闭回 dashboard。
5. 面包屑：`/admin/pages/trash` → 首页/页面管理/回收站；其余页 → 首页/当前。
6. 权限指令：业务页临时挂 `v-auth="'not-exist'"` 元素 → 普通账号隐藏、admin（`*`）显示；`v-auth-all` 与语义。
7. 404/403：访问 `/xxx` → 壳内 404；普通账号 `/admin/roles` → 403。
8. 主题：ThemesPopover 切暗色/主色，壳（侧栏/页签/面包屑/进度条）联动；`--app-tabs-header-height` 生效。
9. **Tailwind**：`class="flex items-center gap-4"` 等工具类生效、preflight 未破坏 Element Plus 组件、build 无 Tailwind 相关报错、vite 版本兼容。
10. 体验件：进度条出现/消退、全屏生效。
11. 回归：`pages` 打开编辑器/预览（跨源 window.open）、`roles` 授权树、`logs`/`dashboard` 图表、vxe 表格操作正常。
12. `pnpm typecheck --filter=admin` 通过；可选 `pnpm lint --filter=admin`。

---

## 附：外部依据（pure-admin-thin v6.2.0，已远程核实）

- `package.json`：`devDependencies` 含 `tailwindcss@^4.1.16`、`@tailwindcss/vite@^4.1.16`；依赖 `element-plus@^2.11.5`、`vue@^3.5.22`、`vue-router@^4.6.3`、`vite@^7.1.12`、`@vueuse/core@^14.0.0`、`echarts@^6.0.0`、`nprogress@^0.2.0`。
- `src/main.ts`：`import "./style/tailwind.css"`（注释：一定要在 main.ts 导入，防 hmr 慢），且 `import * as directives` 全局注册 v-auth 等自定义指令——与本文 §5.4/§6 设计一致。
- 布局/权限/页签均采用 SFC 实现，本文档已抽象为 TSX 等价设计。
