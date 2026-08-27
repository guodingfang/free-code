# renderer 首屏加载优化方案（A/B/C 三层）

> 本方案取代旧 `docs/renderer-optimization.md`（其 import.meta.glob 懒加载、注册表分拆、提取主题工具、清理依赖等思路被本方案吸收并升级）。
> 状态：已评审通过，按 A → B → C 分步实施，每步独立 commit 便于回滚。

## 一、问题与基线

`apps/renderer`（低代码运行时渲染器，端口 9540）首屏加载慢。实测 `apps/renderer/dist/index.html` 的 modulepreload + chunk 体积：

| 首屏加载资源 | 体积 | 内容 | 来源 |
| --- | --- | --- | --- |
| `monaco_editor-*.js` | **4.1MB** | monaco-editor 全量 | `main.ts:5` 走 `@free-code/ui` 桶 → `CodeEditor.tsx` 顶层 `import * as monaco` |
| `vue-*.js` | 655KB | vue 核心 + **element-plus 误并入** | 共享 manualChunks `id.includes('vue')` 命中 pnpm peer 后缀 `vue@3.5.40` |
| `vue-*.css` | 646KB | element-plus 组件样式 | 同上 |
| `src-*.js` / `index-*.js` / runtime | ~70KB | 应用源码 | — |
| `monaco_editor-*.css` | 161KB | monaco 样式 | 同上 |

首屏合计 ≈ **5.0MB JS + 810KB CSS**。另懒加载路由 chunk `demo-*.js = 1.1MB`（echarts ~450KB + vxe-table ~600KB + 全部 45+ 组件）。

### 三大根因

1. **monaco 进首屏关键路径**：`main.ts` 只为了 `resolveTheme/darkTokens` 却从 `@free-code/ui` 桶入口导入。桶 `packages/ui/src/index.ts` 用 `export *` 静态 re-export `CodeEditor`（其顶层 `import * as monaco from 'monaco-editor'`），monaco 不可 tree-shake → 4.1MB 被 `modulepreload` 进首屏。
2. **element-plus 误并入首屏 vue chunk**：`packages/internal/vite-config/index.ts` 的 manualChunks 用 `id.includes('vue')`，pnpm 下命中 peer 后缀 `vue@3.5.40` → element-plus/@vueuse/vue3-dnd 全被吞进 `vue` chunk，且 vue 核心是入口静态依赖 → 首屏被迫加载。
3. **demo chunk 全量**：`packages/components/src/FreeRender/FreeRender.tsx` 用 `import * as Components from '../index'` + 运行时 `Components[el.type]` 查表 → 整个 components 桶（echarts、vxe-table、15 表单项）无法 tree-shake，全量进 demo chunk。

参考：`apps/editor` 已解决 monaco（alias + `defineAsyncComponent` + `codeSplitting.groups` 的 `includeDependenciesRecursively: false`），renderer 未复用。

---

## 二、方案分层

| 层 | 内容 | 首屏 JS | 风险 | 改动量 |
| --- | --- | --- | --- | --- |
| **A** | renderer 入口深导入 Themes + 修 manualChunks | 5.0MB → ~250KB | 低 | 2-3 文件 |
| **B** | ui 桶拆掉 CodeEditor（根因加固，防回归） | 不变 | 低 | 1 文件 |
| **C** | FreeRender 组件级懒加载注册表 | 不变（demo 拆分） | 中 | ~5 文件 |

---

## 三、A 层改动清单（必做，低风险）

### A1. 入口深导入 Themes，绕开 ui 桶

- **文件**：`apps/renderer/src/main.ts`（第 5 行）
- **改动**：
  ```ts
  // 原
  import { resolveTheme, darkTokens } from '@free-code/ui';
  // 新
  import { resolveTheme, darkTokens } from '@free-code/ui/src/Themes';
  ```
- **配套**：`packages/ui/package.json` 的 `exports` 增加子路径（纯增量，不动 `.`，所有 app 受益，无 Vite 配置改动）：
  ```jsonc
  "exports": {
    ".": "./src/index.ts",
    "./src/Themes": "./src/Themes/index.ts",
    "./src/CodeEditor": "./src/CodeEditor/index.ts",
    // 可选一并补：./src/General ./src/Dialog ./src/JsonViewer ./src/Tabs ./src/Empty
  }
  ```
- **已验证**：`packages/ui/src/Themes/varConfig.ts` 只依赖 `@free-code/utils`，不引 element-plus/monaco；全仓 `grep from '@free-code/ui'` 仅 `renderer/main.ts` 在根桶上用 Themes。
- **效果**：monaco（4.1MB JS + 161KB CSS）从入口静态依赖图完全消失；element-plus 也离开入口静态图。
- **回滚**：还原 main.ts 一行；exports 条目是加法。

### A2. 修共享 manualChunks：`id.includes('vue')` → 精确匹配

- **文件**：`packages/internal/vite-config/index.ts`（第 39-40 行）
- **改动**：
  ```ts
  manualChunks(id: string) {
    if (id.includes('node_modules')) {
      if (id.includes('/node_modules/vue/') || id.includes('/node_modules/pinia/') || id.includes('/node_modules/vue-router/')) return 'vue';
      if (id.includes('element-plus') || id.includes('@element-plus')) return 'element';
      if (id.includes('monaco-editor')) return 'monaco_editor';
      if (id.includes('vue3-dnd')) return 'dnd';
    }
  }
  ```
- **影响面**：共享配置仅 renderer 直接使用；editor 已用 `codeSplitting.groups` 覆盖；admin/playground 各用自有 config。editor/admin 内同款 `id.includes('vue')` 记为跟进项。
- **效果**：element-plus 归入独立 `element` chunk；配合 A1，element chunk 只随用到 EP 的页面导航加载，不再首屏。

### A3（可选）根路径重定向

- `apps/renderer/src/router/modules/routes.ts` 数组首位加 `{ path: '/', redirect: '/demo' }`（当前根路径空白）。

---

## 四、B 层改动清单（加固，防回归）

### B1. 从 ui 桶移除 `CodeEditor`

- **文件**：`packages/ui/src/index.ts`（第 5 行）
- **改动**：删除 `export * from './CodeEditor';`，加注释「桶入口不再导出 CodeEditor，请深导入 `@free-code/ui/src/CodeEditor`」。
- **已验证**：全仓无人用桶拿 CodeEditor（editor 全部 `@free-code/ui/src/CodeEditor` 深导入 + `defineAsyncComponent` 懒加载）。
- **效果**：任何 ui 桶消费者（component-playground/admin/未来 app）都不会再被拖进 monaco。

### B2（可选，后续单独做）JsonViewer 移出桶

- 桶使用方 3 处（editor 的 ApiConfig/EventConfig、playground 的 JsonViewerDemo）改 `@free-code/ui/JsonViewer`（exports 已有该键），再删桶导出。JsonViewer 仅 ~50KB，非关键路径，不阻塞主线。

### B3. `sideEffects: false` 结论：不要盲加

- `CodeEditor.tsx`/`JsonViewer` 顶层有 `css()` 副作用；`TableGrid.tsx` 有 `import 'vxe-table/lib/style.css'` 副作用。给 ui/components/plugins 整体加 `sideEffects:false` 会把这些 CSS/副作用 tree-shake 掉。不推荐。

---

## 五、C 层改动清单（组件级懒加载，重点）

### C1. 新增 `packages/components/src/FreeRender/registry.ts`

把 FreeRender 从「静态 `import * as Components from '../index'`」改为「type → 异步 loader」，让 Rollup 把 demo chunk（1.1MB）拆成 核心引擎 + element + charts(echarts) + table(vxe) + 各组件小块。

```ts
// registry.ts —— 静态可分析 → 可 code-splitting
import { defineAsyncComponent, defineComponent, type Component } from 'vue';
import type { ComponentSlotDef } from '@free-code/types';

export type ComponentLoader = () => Promise<Record<string, any>>;
export type ComponentConfig = { slots?: ComponentSlotDef[] } & Record<string, any>;

// 1) 组件异步注册表：type → () => import(组件 index).then(m => m.Xxx)。
//    每个组件目录 index 统一命名导出（如 Charts/PieChart/index.ts export { default as PieChart }）。
export const componentRegistry: Record<string, ComponentLoader> = {
  Flex: () => import('../Container/Flex').then((m) => m.Flex),
  Card: () => import('../Container/Card').then((m) => m.Card),
  Form: () => import('../Container/Form').then((m) => m.Form),
  Grid: () => import('../Container/Grid').then((m) => m.Grid),
  Div: () => import('../Container/Div').then((m) => m.Div),
  PageContainer: () => import('../Container/Page').then((m) => m.Page),
  TabPanelPage: () => import('../Container/TabPanelPage').then((m) => m.TabPanelPage),
  SearchForm: () => import('../Scene/SearchForm').then((m) => m.SearchForm),
  TablePro: () => import('../Scene/TablePro').then((m) => m.TablePro),   // → vxe chunk
  ChartPro: () => import('../Scene/ChartPro').then((m) => m.ChartPro),   // → charts chunk
  // FormItems（15 个）：Input/InputNumber/Select/DatePicker/DatePickerRange/Radio/CheckBox/Switch/
  //   TextArea/TimePicker/TimePickerRange/Segmented/Cascader/Slider/TreeSelect/Upload
  // Charts（8 个）：PieChart/LineChart/ColumnChart/BarChart/TinyLine/TinyColumn/Progress/RingProgress
  // Functional/Basic/Layout：Tabs/Tab/Button、Image/Title/Text/Link、Space/Divider/Row/Col
  // Page: () => import('../Page').then((m) => m.Page),
};

// 2) Config 注册表：同步引入各 Schema（纯数据，已验证不含 echarts/vxe，零成本进核心 chunk）。
import PieChartConfig from '../Charts/PieChart/Schema';
// … 每个 type 对应一份 Schema.ts …
export const configRegistry: Record<string, ComponentConfig> = {
  PieChart: PieChartConfig,
  // …
};

// 3) 缓存 defineAsyncComponent 包装（模块级共享，避免每次渲染重建组件定义）
const asyncCache = new Map<string, Component>();
const LoadingFallback = defineComponent({ setup: () => () => <div style="min-height:40px" /> });

export function resolveComponent(type: string): Component | undefined {
  const loader = componentRegistry[type];
  if (!loader) return undefined;
  let comp = asyncCache.get(type);
  if (!comp) {
    comp = defineAsyncComponent({ loader, loadingComponent: LoadingFallback, delay: 200, suspensible: false });
    asyncCache.set(type, comp);
  }
  return comp;
}
export function resolveConfig(type: string): ComponentConfig | undefined {
  return configRegistry[type];
}
```

> 若 registry 文件用到 JSX（LoadingFallback），存 `.tsx`；否则用 `h()` 渲染占位。

### C2. 改造 FreeRender 渲染路径

- **文件**：`packages/components/src/FreeRender/FreeRender.tsx`
- 删 `import * as Components from '../index';`，改 `import { resolveComponent, resolveConfig } from './registry';`
- `renderElement` 中：`AsyncComponent = resolveComponent(el.type)`，未命中返回 `null`（现状行为一致）；`ComponentConfig = resolveConfig(el.type)` 同步取 slots。
- `defineAsyncComponent` 完整转发 attrs/slots，递归嵌套子组件同样按各自 type 异步解析，机制自洽，无 Suspense 需求。
- `Render.tsx`（已被确认非活动代码引用）同步替换或标注遗留不动。

### C3. RendererRoot 注册表注入（解耦 + 多部署按需）

- `FreeRender` 增可选 prop `registry`（Partial<{components; configs}>），setup 内与默认注册表合并。
- `packages/renderer/src/RendererRoot.tsx` 透传 `registry` prop。不传时完全等价现状，**向后兼容**。

### C4. plugins 子路径深导入（防 charts/table 交叉污染）

- `packages/plugins/package.json` 的 exports 增加 `"./echarts"`、`"./vxe-grid"` 子路径。
- 把 `packages/components` 内 10 处从 `@free-code/plugins` **桶**改为深导入：
  - `Scene/TablePro/TablePro.tsx` → `@free-code/plugins/vxe-grid`
  - `Scene/ChartPro/ChartPro.tsx` + `Charts/{PieChart,LineChart,ColumnChart,BarChart,TinyLine,TinyColumn}` → `@free-code/plugins/echarts`
- 效果：charts chunk 只含 echarts，table chunk 只含 vxe，互不串扰。

### C5. 兼容性结论（已验证）

- **Editor 零改动**：`apps/editor/src/components/EditorFreeRender.tsx` 是独立渲染器（自带 `DropElement` + `useDrop`），直接 `import * as Components from '@free-code/components'`，**不经过 FreeRender**。components 桶继续全量导出（Editor 依赖），C 层不改桶。
- **types / mock 零改动**：`ComItemType`/`ComponentSlotDef` 不变；mockPageData 用到的 `Tabs/Tab/TabPanelPage/Card/ChartPro/Title/TablePro/SearchForm/Input/Select/Div/Button` 全部在注册表覆盖内。
- **未知 type**：现状 `!Component → null`，注册表 `undefined → null`，行为一致。

### C6. 备选方案对比（为何用显式注册表而非 glob）

| 方案 | 结论 |
| --- | --- |
| 显式注册表（推荐） | 静态可分析、type↔模块 1:1、可审计、天然支持注入覆盖 |
| `import.meta.glob` | 路径→type 推导有歧义（Page vs Container/Page、多目录同名）、会误吞非组件 index.ts、难精确分组 |
| 仅注册表分拆 | 简单但 echarts/vxe 仍全量，demo 页不降 |

### C7. 风险与回滚

- **type 漏注册 → 节点空白**：registry 对未命中 type 打 `console.warn`；加单测断言「mock pageData 全 type 覆盖」。
- **懒加载白屏/抖动**：`loadingComponent` + `delay` 缓解。
- **回滚**：registry 是新增文件，FreeRender 改回 `import * as Components` 即整体回退；plugins 深导入是 exports 加法，回退即还原导入语句。

---

## 六、验证方式

1. **构建产物**：`pnpm build` 后检查 `apps/renderer/dist/index.html`：
   - `modulepreload` 不再含 `monaco_editor-*`、element 大 CSS 不在首屏；vue chunk 回落到 ~200KB 级。
   - C 层：`dist/static/js/` 出现 element/charts/vxe 独立 chunk，`demo-*.js` 从 1.17MB 降至 ~200-300KB。
   - 改造前后各 `pnpm build` 一次，对比 preload 列表与 chunk 体积。
2. **类型检查**：renderer/ui/components/plugins 各自 `pnpm typecheck`。
3. **运行验证**：`pnpm dev` 起 renderer（9540），`/demo` 导航后 Network 观察按需 chunk 并行加载、Tabs 内组件正常渲染；构造一个只含 Card/Title 的 pageData 验证 echarts/vxe **完全不请求**。

### 六.X A/B 层验证结果（已实测）

`pnpm --filter renderer build` 后 `apps/renderer/dist/index.html` 首屏 preload 列表：

| 首屏资源 | A1+A2（manualChunks） | A1+A2+codeSplitting 修复后 |
| --- | --- | --- |
| `element-*.js` | 561KB ❌ 被 preload | **不出现** ✅ |
| `element-*.css` | 211KB ❌ 被 preload | **不出现** ✅ |
| `vue-*.js` | 28.6KB | 28.7KB |
| `runtime-core-*.js`（共享 vue runtime） | — | 67.1KB（独立出来，entry 与 element 共用）|
| `src-*.js` / `index-*.js` | ~70KB | ~74KB |
| CSS | 213KB | **2.0KB** ✅ |

首屏 JS 从 **~5.0MB → ~171KB**，CSS 从 **~810KB → ~2KB**。

> 关键修复：Rolldown `manualChunks` 默认会递归把组内模块的依赖（element-plus 依赖的 vue reactivity、lodash）吞进同一 chunk，导致入口因需要 vue reactivity 而被迫静态加载 element chunk。改用 `codeSplitting: { includeDependenciesRecursively: false, groups: [...] }`（与 `apps/editor/vite.config.ts` 一致）后，共享依赖回落到独立 `runtime-core` chunk，element 只在 `/demo` 导航时按需加载。

### 六.Y C 层验证结果（已实测）

C 层（FreeRender 注册表 + plugins 子路径深导入）落地后，`pnpm --filter renderer build` 的 chunk 拆分：

| chunk | A/B 层 | C 层后 | 说明 |
| --- | --- | --- | --- |
| `demo-*.js` | 1356KB | **76KB** ✅ | 原全量桶（echarts+vxe+45 组件）拆出 |
| `echarts-*.js` | （含在 demo） | 599KB | 独立 chunk，仅渲染图表时加载 |
| `TablePro-*.js` | （含在 demo） | 514KB | vxe-table 独立 chunk，仅 TablePro 渲染时加载 |
| `element-*.js` | 379KB | 379KB | 仍在首屏之外，随 demo 导航按需加载 |
| 各组件小块 | — | 1-20KB 各自 | Card/Tabs/Input/Title… 每 type 一个 async chunk |

首屏 `index.html` preload 仍只含 entry + vue + runtime + src + 若干 <5KB 工具 chunk（~176KB JS + 2KB CSS），**无 element/echarts/vxe/monaco**。构造只含 Card/Title 的 pageData 时，echarts/vxe chunk 完全不请求（chunk 图已证明：它们仅被动态 import() 引用）。

验证结论：mock pageData 全部 12 个元素 type（Tabs/Tab/TabPanelPage/Card/ChartPro/Title/TablePro/SearchForm/Input/Select/Div/Button）均已在注册表覆盖；components 包 `vue-tsc` 通过；renderer 构建 `vue-tsc -b && vite build` 通过。

---

## 七、执行顺序

1. **A1 + A2**（一行导入 + 一行 chunk 判断）→ 首屏收益 ~95%，最低风险，先合。
2. **B1** + A3（删桶一行 + 路由重定向）。
3. **C（C1-C4）**：新增 registry → 改 FreeRender → RendererRoot 注入 → plugins 子路径深导入 → 补 mock 覆盖单测；本地 dev 验证 mock 页后再合。
4. 跟进项（不阻塞）：B2 JsonViewer 移桶、editor/admin 的 `id.includes('vue')` 对齐。

## 八、体积收益估算（raw）

| 层 | 首屏 JS | 首屏 CSS | 说明 |
| --- | --- | --- | --- |
| 现状 | ~5.0MB | ~810KB | monaco 4.1MB + element 655KB（误入 vue chunk）|
| A1+A2 | ~0.25MB | ~10KB | monaco 出图；EP 移入 element chunk 随 demo 导航 |
| B | — | — | 防回归，无新增收益 |
| C | 不变 | 不变 | demo 路由 1.1MB → 核心 ~0.2MB + 懒加载 element/charts/table；后续页面按需加载 |
