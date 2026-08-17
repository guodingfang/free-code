# APIs（数据源）设计方案

> 依据 `docs/设计方案.md`（v2）与 `docs/实现现状与落地计划.md`，对「数据源（apis）」子系统进行完整设计。
> 本文档为**方案讨论稿**，核心决策点已在文末列出，讨论确认后进入实现。

## 1. 背景与目标

**现状问题**（已在落地计划中定位）：

- `packages/types/src/index.ts` 已定义 `ApiType`（丰富的多环境 url / result 响应映射 / tips 等），但**运行时链路完全空白**：
  - `PageState.apis` 存于 store，mock 中为空 `{}`，渲染层零消费。
  - `ConfigType.api`（组件级 `ApiConfig`）无人读取；`ConfigType.source` 仅 `TablePro` 一个消费点。
  - `HttpClient`（`packages/utils/src/axios.ts`）是死代码：token 硬编码 `'222'`，无任何真实调用方。
  - 无 fetch、无 loading 状态、无表达式求值。
- 三套设计并存：现有 `ApiType`、`docs/api-integration-plan.md`（每组件 `useApiData`）、v2（页面级 `apis` + 集中式 DataEngine）。

**本方案目标**：建立「页面级数据源定义 + 集中式 DataEngine + 组件声明式/表达式绑定 + 编辑器配置面板」的完整数据闭环，让 TablePro / ChartPro / 图表类组件能接入动态数据。

## 2. 已确认的核心决策

| 决策点 | 结论 |
| --- | --- |
| sourceType 枚举 | **完全照 v2 四类型**：`api \| database \| static \| expression` |
| 组件绑定方式 | **两者兼有，本版都做**：声明式 `config.api` 自动注入 + `{{ }}` 表达式绑定 |
| ApiType 丰富字段 | **保留**：多环境 url、result 响应映射、tips、params、replaceData、sendOn、isCors |

## 3. 总体架构

```
┌─────────────────────────────────────────────────────────────┐
│ 编辑器 / 渲染器                                               │
│   PageInterface（页面数据源管理）  ApiConfig（组件绑定）       │
│                    ↓ 写入 pageStore.apis / config.api         │
│  useDataStore（Pinia）← 集中式 DataEngine                     │
│     states: { apiId → ApiState { loading, data, error, … } } │
│     load/reload/ensureLoaded（sourceType 分发 + result 映射）  │
│                    ↑ 请求                                      │
│  HttpClient（utils/axios.ts，修复 token/env/headers）          │
└─────────────────────────────────────────────────────────────┘
                          ↓ 渲染注入
┌─────────────────────────────────────────────────────────────┐
│ FreeRender / EditorFreeRender                                 │
│   useResolvedConfig(mapItem)：                                │
│     1) 声明式：config.api={apiId,sourceField} → 注入 data/loading │
│     2) 表达式：props 中 "{{ … }}" → resolveExpressions(ctx)     │
│   → 产出「解析后的 config」传给组件                            │
└─────────────────────────────────────────────────────────────┘
```

关键设计原则：

- **页面级唯一数据源**：apis 字典挂在 `pageStore.apis`，组件通过 `config.api.apiId` 引用（与 v2 的 `elementsMap` 唯一数据源思想一致）。
- **集中式 DataEngine**：一个 api 只发一次请求，多组件引用共享同一份 `ApiState`（天然去重）。
- **渲染层不感知网络**：组件拿到的是已解析的 `data/loading/error`，不关心来源。

## 4. 数据模型（`packages/types/src/index.ts`）

### 4.1 页面级数据源定义 `ApiDefinition`

在现有 `ApiType` 基础上改造：`sourceType` 归一为四类型，保留全部丰富字段，新增 `autoLoad` / `mockData` / 其它 sourceType 专属字段。

```ts
export type ApiSourceType = 'api' | 'database' | 'static' | 'expression';

export interface ApiDefinition {
  id: string;
  name: string;
  sourceType: ApiSourceType;
  /** 页面加载后是否自动请求 */
  autoLoad: boolean;
  /** 无后端时的本地 mock 数据（优先级最高，便于联调/演示） */
  mockData?: any;

  // ===== sourceType === 'api' 专属（保留现有 ApiType 丰富字段）=====
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  contentType?: string;
  baseApi?: string;
  stgApi?: string;   // 测试环境
  preApi?: string;   // 预发环境
  prdApi?: string;   // 生产环境
  sendOn?: string;   // 触发时机（预留，如 'onLoad' / 'onSearch'）
  replaceData?: 'merge' | 'cover' | 'reserve';
  params?: Record<string, any>;
  body?: any;
  isCors?: boolean;
  /** 响应包络映射：{code, codeValue, data, msg} */
  result?: { code: string; codeValue: number; data: string; msg: string };
  /** 数据字段路径（组件级 ApiRef.sourceField 未设时的默认值） */
  sourceField?: string;
  tips?: { success: string; fail: string; isError: boolean };

  // ===== sourceType === 'static' 专属（原 ApiType.source）=====
  data?: any;

  // ===== sourceType === 'expression' 专属 =====
  expression?: string;   // 如 "{{ apis.a.data.filter(i => i.enabled) }}"

  // ===== sourceType === 'database' 专属 =====
  connection?: string;   // 数据源连接名
  sql?: string;          // 查询语句 / 表名
}
```

> 迁移说明：现有 `ApiType.sourceType?: string`（未使用）、`source: any`（静态数据）→ 对应 `sourceType: ApiSourceType` 与 `data`。当前 `apis` 恒为 `{}`，改造无数据迁移成本。

### 4.2 组件绑定 `ApiRef`

替换现有 `ConfigType.api: ApiConfig`（json/api/variable/download 那套）：

```ts
export interface ApiRef {
  /** 引用的页面级 apis 字典 key；null 表示未绑定 */
  apiId: string | null;
  /** 从 data 中提取的字段路径，如 'list'、'rows'、'a.b'；空串取整个 data */
  sourceField: string;
}
```

`ConfigType.api` 类型改为 `ApiRef`。`ConfigType.source` 保留（运行时由 DataEngine 注入解析结果，`TablePro` 现有 `config.source ?? props.data` 逻辑不变）。

> 兼容说明：现有 `ComponentType.api: { [key: string]: ApiType }`（组件私有 api 字典）在 v2 中废弃——组件不拥有数据源，只引用页面级数据源。`mockPageData` 里遍布的 `api: {}` 保留为兼容，类型可放宽为 `{ [key: string]: any }` 或后续删除。

### 4.3 运行时状态 `ApiState`

```ts
export interface ApiState {
  loading: boolean;
  data: any;        // 已从响应包络提取出的「数据体」（result.data 之后）
  rawData: any;     // 完整响应（未提取包络）
  error: any;       // 失败原因 / 错误信息
}
```

## 5. DataEngine（`packages/store/src/modules/data.ts`，新增）

`useDataStore`（Pinia），集中管理所有数据源状态与请求生命周期。

```ts
interface DataState {
  states: Record<string, ApiState>;   // 响应式
  definitions: Record<string, ApiDefinition>; // apiId → 定义（由 pageStore 同步）
}

const useDataStore = defineStore('data', {
  state: (): DataState => ({ states: {}, definitions: {} }),
  actions: {
    // 页面数据加载后调用：同步定义 + 触发 autoLoad
    syncApis(apis: Record<string, ApiDefinition>): void,
    // 加载（幂等，避免重复请求）
    ensureLoaded(apiId: string, params?: Record<string, any>): Promise<void>,
    // 强制重新加载（刷新/分页/搜索用）
    reload(apiId: string, params?: Record<string, any>): Promise<void>,
    // 清理（切页时重置）
    clear(): void,
  },
});
```

**`load(apiId, params)` 内部流程**（按 `sourceType` 分发）：

1. `definitions[apiId]` 取定义；若未定义，`states[apiId] = { loading: false, data: undefined, error: '未找到数据源' }`。
2. `loading = true`。
3. **mock 优先**：`mockData !== undefined` → 直接 `data = mockData`，走 success 分支。
4. 按 sourceType 分发：
   - **static**：`data = def.data`（同步，立即完成）。
   - **expression**：`data = evaluateExpression(def.expression, ctx)`（见 §7，ctx 含其它 apis / vars）。
   - **api**：`HttpClient.request({ url: resolveEnvUrl(def), method, headers, params, data: body })` → 解析包络。
   - **database**：走预留的 DB 适配层（本版先抛「未实现」，仅占位）。
5. **api 响应包络解析**（用 `def.result`）：
   - `def.result` 存在：读 `resp[result.code]` 与 `result.codeValue` 比对；一致 → `rawData = resp`，`data = resp[result.data]`；不一致 → `error = resp[result.msg]`。
   - `def.result` 不存在：`data = resp`（整包当数据）。
6. `loading = false`；失败时 `error` 记录，并按 `tips` 决定是否弹出系统错误提示（`tips.isError`）。
7. 同一 `apiId` 多组件引用：共享同一 `states[apiId]`，不会重复请求。

**多环境 url**：`resolveEnvUrl(def)` 依据当前环境（`import.meta.env.VITE_ENV`，如 `stg/pre/prd`）在 `url/stgApi/preApi/prdApi` 中选取；未匹配则回退 `url`（见「待讨论点」）。

**触发时机**：

- `autoLoad: true` → `syncApis` 时立即 `load`。
- 组件声明式绑定 → `FreeRender` 在挂载时 `ensureLoaded(apiId)`（幂等，若已在 loading/已加载则跳过）。
- 事件动作（未来）→ `reload(apiId, params)`，如 SearchForm 查询按钮刷新表格。

## 6. 组件绑定与渲染注入

### 6.1 声明式绑定（`config.api`）

`packages/components/src/FreeRender/resolveConfig.ts`（新增，编辑器与渲染器共用）：

```ts
// 对单个组件，产出「解析后的 config」：
// 1) 若 config.api.apiId 有效 → ensureLoaded + 注入 data/loading/error
// 2) 深遍历 props 求值 "{{ … }}" 表达式
export function useResolvedConfig(
  mapItem: ComponentType | undefined,
): ComputedRef<ConfigType> {
  const dataStore = useDataStore();
  return computed(() => {
    if (!mapItem) return {} as ConfigType;
    const cfg = cloneDeep(mapItem.config);
    const { apiId, sourceField } = (cfg.api as ApiRef) || {};

    // —— 声明式数据注入 ——
    if (apiId) {
      dataStore.ensureLoaded(apiId);          // 幂等触发
      const st = dataStore.states[apiId];
      if (st) {
        const resolved = sourceField ? getByPath(st.data, sourceField) : st.data;
        cfg.props.data = resolved;
        cfg.props.loading = st.loading;
        cfg.props.error = st.error;
      }
    }

    // —— 表达式求值（§7）——
    const ctx = buildExpressionContext(dataStore);
    cfg.props = resolveExpressions(cfg.props, ctx) as any;

    return cfg;
  });
}
```

- `getByPath(obj, 'a.b.c')`：路径取值工具（复用或新增到 `packages/utils`）。
- `sourceField` 优先级：组件级 `ApiRef.sourceField` > api 级 `ApiDefinition.sourceField`。
- 注入 `data/loading/error` 到 `cfg.props`，组件仍通过 `props.config.props.data` 读取（与现有 `TablePro`/图表组件一致，无需改组件内部）。

### 6.2 接入两处渲染路径

- `packages/components/src/FreeRender/FreeRender.tsx`：`renderElement` 中，把 `{...pick(map || {}, ['config'])}` 改为传入 `useResolvedConfig(map).value` 解析后的 config。运行时（RendererRoot）即自动具备数据能力。
- `apps/editor/src/components/EditorFreeRender.tsx`：`DropElement` 中 `{...pick(elementMap.value, ['config'])}` 同样替换为解析后的 config。

> 两处都复用 `resolveConfig.ts`，避免逻辑分叉。`useResolvedConfig` 内部调用 `useDataStore()`（`packages/components` 已依赖 `@free-code/store`）。

## 7. 表达式引擎（`packages/utils/src/expression.ts`，新增）

**契约**：

```ts
// 字符串是否含 "{{ … }}" 表达式
export function hasExpression(v: unknown): boolean;
// 求值单条表达式
export function evaluateExpression(expr: string, context: Record<string, any>): any;
// 深遍历对象/数组，解析所有含表达式的值（纯字符串整体表达式返回求值结果，混合字符串做拼接）
export function resolveExpressions<T>(value: T, context: Record<string, any>): T;
// 构建数据源相关上下文：{ apis: { id: { data, loading, error, rawData } }, vars: {…} }
export function buildExpressionContext(dataStore: any): Record<string, any>;
```

**上下文**：

- `apis.{id}.data` / `.loading` / `.error` / `.rawData`
- `vars.{name}`（页面变量，PageVar 面板落地后接入，本版先给空对象占位）

**求值安全**：表达式引擎**只允许**属性访问、数组索引、字面量、运算符、三元、及数组/对象白名单方法（如 `filter/map/reduce/slice/includes/join`），**禁止**访问 `window/document/process/fetch` 等全局。实现二选一（见「待讨论点」）：

- 方案 A：`jsep`（轻量 JS 表达式解析，零依赖）+ 自定义白名单求值器。
- 方案 B：手写递归下降解析器 + 同款白名单求值器。

**示例**：`props.data = "{{ apis.users.data.filter(i => i.age > 18) }}"`、`props.title = "共 {{ apis.users.data.length }} 条"`。

## 8. Store 改造

### 8.1 `packages/store/src/modules/page.ts`

- `PageState.apis` 类型改为 `Record<string, ApiDefinition>`（默认 `{}`）。
- 新增 actions：`setApis(apis)`、`upsertApi(api)`、`removeApi(id)`。
- `setPageData` 中在 `this.apis = data.apis` 后调用 `useDataStore().syncApis(this.apis)`。

### 8.2 `packages/store/src/modules/editor.ts`

- 新增 `editElementApi(apiRef: ApiRef)`：写入选中组件的 `config.api`，`_captureHistory('配置数据源')`。写入 `config.api` 会被现有历史快照（深拷贝 elementsMap）自动覆盖，undo/redo 天然生效。

### 8.3 撤销/重做

- 组件绑定 `config.api` 在 `elementsMap` 内，已被现有历史机制覆盖。
- 页面级 `apis` 字典不在历史快照内（可选：把 `apis` 纳入 `HistorySnapshot`，见「待讨论点」）。

## 9. HttpClient 修复（`packages/utils/src/axios.ts`）

- 移除硬编码 `token = '222'`，改为从用户态读取（`useUserStore` / localStorage token），未登录时不附加 Authorization。
- 响应拦截器保持透传，包络解析交给 DataEngine（不在拦截器里做，避免职责耦合）。
- `ApiDefinition.headers` 作为每次请求的额外头。

## 10. 编辑器面板

### 10.1 页面级：`LeftPanel/components/PageInterface.tsx`（改造桩）

数据源列表管理（Element Plus 表格/列表 + 新增/编辑抽屉或内联表单）：

- 展示 `pageStore.apis` 列表（name / sourceType / url / autoLoad）。
- 新增/编辑表单按 `sourceType` 动态切换字段：
  - **api**：url + method + 多环境 url（stg/pre/prd）+ headers + params/body + `result` 响应映射（code/codeValue/data/msg）+ `sourceField` + `tips` + `isCors` + `replaceData`。
  - **static**：JSON 编辑器（复用 `@free-code/ui` 的 CodeEditor/Monaco）编辑 `data`。
  - **expression**：表达式输入框（Monaco）。
  - **database**：connection + sql。
- 「测试请求」按钮：调 `dataStore.reload(id)`，展示 `states[id]` 的 data/error 反馈。

### 10.2 组件级：`RightPanel/components/ApiConfig.tsx`（改造桩，「数据」tab）

组件数据源绑定：

- 「数据源」下拉：从 `pageStore.apis` 选择 `apiId`（或「无」）。
- 「字段路径」输入：`sourceField`。
- 写入走 `editorStore.editElementApi({ apiId, sourceField })`。
- 展示当前 `dataStore.states[apiId]` 的 loading/data/error 预览，便于联调。

> 复用现有 RightPanel 的 `Tabs`（已含「数据」tab），无需改 `RightPanel/index.tsx` 结构，只需替换 ApiConfig 组件实现。

## 11. 数据流总览（以 TablePro 为例）

1. 用户在 `PageInterface` 配置 `apis.userList`（sourceType=api，url，result 映射）。
2. 在 `ApiConfig` 把 TablePro 的 `config.api` 设为 `{ apiId: 'userList', sourceField: 'list' }`。
3. 渲染时 `FreeRender.useResolvedConfig`：
   - `ensureLoaded('userList')` → `DataEngine.load` → `HttpClient` 请求 → 包络解析 → `states.userList.data = { list: [...], total: 20 }`。
   - 注入 `props.data = state.data.list`、`props.loading`。
4. `TablePro` 的 `tableData = config.source ?? props.data` 读取到列表，`loading` 联动加载态。
5. 表达式场景：`props.data = "{{ apis.userList.data.list }}"` 同样可用。

## 12. 分阶段落地计划

| 阶段 | 内容 | 涉及文件 |
| --- | --- | --- |
| **P0 类型 + 引擎** | ① types 新增/改造（ApiSourceType / ApiDefinition / ApiRef / ApiState；ConfigType.api → ApiRef）<br>② `useDataStore`（DataEngine）<br>③ page/editor store actions<br>④ HttpClient 修复 | `packages/types/src/index.ts`<br>`packages/store/src/modules/data.ts`（新）<br>`packages/store/src/modules/page.ts`、`editor.ts`<br>`packages/utils/src/axios.ts` |
| **P1 声明式绑定** | ⑤ `resolveConfig.ts` + FreeRender / EditorFreeRender 接入<br>⑥ 校验 TablePro/ChartPro/Charts 读取注入数据 | `packages/components/src/FreeRender/resolveConfig.ts`（新）<br>`packages/components/src/FreeRender/FreeRender.tsx`<br>`apps/editor/src/components/EditorFreeRender.tsx` |
| **P2 表达式引擎** | ⑦ `expression.ts` 解析/求值/resolveExpressions<br>⑧ 接入 resolveConfig 上下文 | `packages/utils/src/expression.ts`（新） |
| **P3 面板** | ⑨ PageInterface 数据源管理<br>⑩ ApiConfig 组件绑定<br>⑪ mock 增加一个示例 api | `apps/editor/src/views/editor/components/LeftPanel/components/PageInterface.tsx`<br>`apps/editor/src/views/editor/components/RightPanel/components/ApiConfig.tsx`<br>`packages/mock/src/mockPageData.ts` |
| **P4 验证** | ⑫ typecheck / lint / 编辑器 + 渲染器手动验证 | — |

> P1 不依赖 P2（声明式绑定可独立跑通）；P2 表达式引擎可并行/后续接入。

## 13. 验证方式

- `pnpm typecheck`、`pnpm lint` 通过。
- `pnpm dev:editor`：PageInterface 新建一个 `static` 数据源（含 `data`）→ ApiConfig 绑定到 TablePro → 画布表格显示静态数据；再建一个 `expression` 数据源验证表达式路径。
- 本地起一个 mock 接口（或临时用 `mockData`）验证 `api` 类型：请求 → loading 态 → 包络解析 → 表格渲染。
- `pnpm dev:renderer`：`RendererRoot` 用带 `apis` 的 pageData 渲染，验证运行时（非编辑器）同样能加载数据。

## 14. 待讨论点

1. **表达式引擎实现**：`jsep` + 白名单求值器 vs 手写递归下降？（影响安全性与复杂度）
2. **多环境 url 切换依据**：`import.meta.env.VITE_ENV` 环境变量，还是编辑器顶部手动切换环境？（当前代码无环境切换 UI）
3. **页面级 apis 是否纳入撤销/重做**：把 `apis` 加进 `HistorySnapshot`（改动小），还是保持 apis 编辑即时生效、不进历史？
4. **`ComponentType.api`（组件私有 api 字典）**：直接删除，还是保留为 `{ [key: string]: any }` 兼容存量 mock？
5. **database sourceType 本版范围**：占位（抛「未实现」）即可，还是需要接入某个具体 DB 适配层？
