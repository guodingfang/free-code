# Renderer 性能优化方案

> ⚠️ **本文档已被 [renderer首屏加载优化.md](./renderer首屏加载优化.md) 取代**（该方案已按 A/B/C 分层评审通过并实施）。本文保留作历史参考。

## 当前问题

Renderer 是平台的只读渲染引擎（端口 9540），只需渲染页面内容，不需要编辑器功能。但由于架构复用了 `@free-code/components` 的完整组件注册表，导致大量编辑器专属代码被打包进 renderer bundle。

### 核心根因：FreeRender 的 barrel import

`packages/components/src/FreeRender/FreeRender.tsx`:

```tsx
import * as Components from '../index'; // ← 导入全部 45+ 组件
// ...
const Component = Components[el.type]; // ← 动态查找，bundler 无法 tree-shake
```

由于 `Components[el.type]` 是动态属性访问，Vite/Rollup 无法在构建时确定哪些组件会被用到，导致**所有组件都被打包**。

---

## 优化方案

### 方案 1：组件懒加载（优先级最高，影响最大）

**问题**：当前 FreeRender 静态导入全部组件。

**方案**：将组件注册表改为 `import.meta.glob` 动态导入，按需加载。

```tsx
// packages/components/src/FreeRender/FreeRender.tsx

// 编译时生成映射表，但每个组件是懒加载的
const componentModules = import.meta.glob(
  [
    '../BasicComp/*/index.ts',
    '../Container/*/index.ts',
    '../Functional/*/index.ts',
    '../LayoutComp/*/index.ts',
    '../Charts/*/index.ts',
    '../Scene/*/index.ts',
    '../FormItems/*/index.ts',
  ],
  { eager: false },
);

// 类型 → 模块路径映射
const TYPE_PATH_MAP: Record<string, string> = {
  Text: '../BasicComp/Text/index.ts',
  Button: '../Functional/Button/index.ts',
  Card: '../Container/Card/index.ts',
  // ... 由脚本根据约定自动生成
};

const loadedComponents: Record<string, any> = {};

const resolveComponent = async (type: string) => {
  if (loadedComponents[type]) return loadedComponents[type];
  const path = TYPE_PATH_MAP[type];
  if (!path) return null;
  const mod = await componentModules[path]?.();
  loadedComponents[type] = mod?.default || mod?.[type];
  return loadedComponents[type];
};
```

**注意**：这要求每个组件目录有 `index.ts` 以 `export { default as Xxx } from './Xxx'` 的命名导出方式。当前各组件目录的 index 基本满足此约定。

**影响**：

- ✅ FormItems（18 个组件）不再打包到 renderer 初始 bundle
- ✅ Charts（8 个组件 + echarts ~1MB）按需加载
- ✅ TablePro（vxe-grid）按需加载
- ✅ 初始 bundle 大幅减小

**改动文件**：

- `packages/components/src/FreeRender/FreeRender.tsx` — 核心修改
- `packages/components/src/FreeRender/Render.tsx` — 同样修改
- 需要新增 `TYPE_PATH_MAP` 自动生成脚本（或手动维护）

**风险**：

- `import.meta.glob` 的 `eager: false` 模式下组件变为异步加载，首次渲染可能有短暂空白
- 需要处理加载失败降级（显示占位符）
- 如果页面组件类型较多（如 10+ 种），会有多次网络请求

---

### 方案 1b：组件注册表分拆（低风险替代方案）

如果不想引入异步加载，可以创建两个注册表：

```tsx
// packages/components/src/registry-renderer.ts — 仅渲染器需要的组件
export { default as Text } from './BasicComp/Text';
export { default as Button } from './Functional/Button';
export { default as Card } from './Container/Card';
// ... 27 个渲染器组件

// packages/components/src/registry-full.ts — 完整注册表（编辑器用）
export * from './registry-renderer';
export { default as Input } from './FormItems/Input';
export { default as Select } from './FormItems/Select';
// ... 18 个编辑器专属组件
```

Renderer 使用 `registry-renderer.ts`，不会打包 FormItems。

**影响**：

- ✅ 去掉 18 个 FormItem 组件 + element-plus 表单组件 JS
- ✅ 同步加载，无异步风险
- ❌ Charts (echarts) 和 TablePro (vxe) 仍然会打包（它们是渲染器组件）

**改动文件**：

- 新增 `packages/components/src/registry-renderer.ts`
- 修改 `packages/components/src/FreeRender/FreeRender.tsx` — 改用 renderer registry
- 编辑器侧保持使用完整 registry

---

### 方案 2：提取主题工具，减轻 `@free-code/ui` 依赖

**问题**：renderer 只需要 `resolveTheme` + `darkTokens`，但只能从 `@free-code/ui` 导入，而 `@free-code/ui` 的 `index.ts` 通过 `export *` 导出了 `CodeEditor`（含 `monaco-editor`）。

```ts
// packages/ui/src/index.ts
export * from './CodeEditor'; // ← CodeEditor 虽被 tree-shake，但模块仍被解析
export * from './Themes'; // ← renderer 只需要这里
```

**方案**：将 `varConfig.ts` 中的 `resolveTheme`、`darkTokens`、`lightTokens`、`adaptElementPlus` 移到 `@free-code/utils`（或新建 `@free-code/theme`）。

```ts
// renderer main.ts 改为：
import { resolveTheme, darkTokens } from '@free-code/utils'; // 或 @free-code/theme
```

**影响**：

- ✅ renderer 不再依赖 `@free-code/ui`（移除整个包）
- ✅ `monaco-editor` 模块完全不被解析
- ✅ 依赖图更清晰

**改动文件**：

- `packages/utils/src/` — 新增 theme.ts（从 varConfig.ts 移入核心函数）
- `packages/ui/src/Themes/varConfig.ts` — 从 utils 重导出
- `apps/renderer/src/main.ts` — 改 import 路径
- `apps/renderer/package.json` — 移除 `@free-code/ui` 依赖

---

### 方案 3：清理 renderer 不必要的直接依赖

**问题**：renderer 的 `package.json` 声明了多个从不直接 import 的包。

```json
// 当前 deps — 标注实际使用情况：
"@free-code/components": "workspace:*",  // ❌ 从未直接 import，已通过 @free-code/renderer 传递
"@free-code/mock": "workspace:*",        // ✅ views/demo/index.tsx 使用
"@free-code/plugins": "workspace:*",     // ❌ 从未直接 import
"@free-code/renderer": "workspace:*",    // ✅ views/demo/index.tsx 使用
"@free-code/store": "workspace:*",       // ❌ 从未直接 import
"@free-code/types": "workspace:*",       // ❌ 从未直接 import
"@free-code/ui": "workspace:*",          // ✅ main.ts 使用（方案 2 后也可移除）
"@free-code/utils": "workspace:*",       // ✅ views/demo/index.tsx 使用
"element-plus": "catalog:",              // ❌ 从未直接 import（peer dep of components）
```

**方案**：移除 ❌ 标记的依赖，pnpm 会通过依赖链正确解析传递依赖。

**改动文件**：

- `apps/renderer/package.json` — 精简 deps

---

### 方案 4：echarts / vxe 插件懒加载

**问题**：图表组件（PieChart、LineChart 等）和 TablePro 静态导入 `@free-code/plugins`（含 echarts ~1MB、vxe-grid）。

**方案**：在 Chart 和 TablePro 组件中使用动态 import：

```tsx
// 当前（静态导入，总是打包）
import { useECharts } from '@free-code/plugins';

// 改为（动态导入，按需加载）
const loadECharts = () => import('@free-code/plugins');
```

**影响**：

- ✅ 页面无图表/表格时，echarts/vxe 不加载
- ❌ 首次渲染图表时需等待插件加载

**改动文件**：

- `packages/components/src/Charts/` 下 8 个组件
- `packages/components/src/Scene/TablePro/`
- 需要 `Suspense` 或 loading 状态

---

## 优先级排序

| 优先级 | 方案                     | 收益                           | 风险                          | 工作量 |
| ------ | ------------------------ | ------------------------------ | ----------------------------- | ------ |
| 🥇     | 方案 1b — 组件注册表分拆 | 去掉 18+ 无用组件 + EP 表单 JS | 低                            | 中     |
| 🥈     | 方案 2 — 提取主题工具    | 去掉 @free-code/ui 依赖链      | 低                            | 低     |
| 🥉     | 方案 3 — 清理依赖        | package.json 更干净            | 低（需验证 pnpm strict 模式） | 低     |
| 4      | 方案 4 — 插件懒加载      | echarts/vxe 按需               | 中（首次渲染延迟）            | 中     |
| 5      | 方案 1 — 全局懒加载      | 最大收益                       | 高（架构变更大）              | 高     |

## 建议执行顺序

1. **先做方案 3 + 方案 2**（低风险、快速见效）— 清理依赖 + 提取主题工具
2. **再做方案 1b**（中等风险）— 拆分组件注册表
3. **视需要做方案 4** — 插件懒加载
