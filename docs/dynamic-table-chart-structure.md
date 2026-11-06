# 业务表格 / 业务图表：显示项与结构动态化（实现方案）

> 面向：前端（组件运行时 / 编辑器） / 产品设计
> **状态：已被 [structure-script.md](./structure-script.md) 取代（2026-10-27）。本文所述 `visibleWhen` /
> `columnsMode` / `seriesFilter` / `skipKeys` 等均未实现，正文仅作历史记录。实际方案见《结构脚本》。**
> 关联：`packages/components/src/Scene/TablePro`、`packages/components/src/Scene/ChartPro`、
> `packages/components/src/FreeRender/resolveConfig.ts`（数据注入与表达式求值）、
> `packages/utils/src/expression.ts`（表达式引擎）、
> `apps/editor/src/components/CustomRenderers`（属性面板控件）、`packages/contract`（字段候选）。
> 数据加载与查询条件的既有链路见 [datasource-autoload-params.md](./datasource-autoload-params.md)。

## 1. 背景与目标

### 1.1 现状

`TablePro` 的列（`columns`）和 `ChartPro` 的系列（`grids[].series`）都是**静态配置**：接口只负责填数，返回的字段集合一变就得回编辑器改一次配置。

### 1.2 参照页的 5 类动态交互

以「陕西中长期持仓总览」（`/new-energy-shaanxi/long-term-trade/Positon-overview`）为准：

| 参照页交互                                                         | 现象                                                                     | 本方案落地方式                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| 图表指标下拉（电量 / 功率）                                        | 图例系列名与单位变化；表格的电量类列换成电力类列；**不换页、不重新请求** | 页面变量 + 列 / 系列逐项 `visibleWhen`（两套配置各挂一个条件）              |
| 交易单元多选                                                       | 图表每个单元一条线；表格每个单元一组列                                   | 表格 `columnsMode: 'group'`；图表 per-grid pivot 或 `auto` + `seriesFilter` |
| 数据展现形式（多日 24 点 / 多日峰平谷 / 单日峰平谷 / 多日 / 多月） | X 轴粒度、行数、列集合变化                                               | 接口参数驱动返回数据；`auto` 跟随字段，条件列兜底                           |
| 持仓分析 / 持仓对比 页签                                           | 整套图表 + 表格切换                                                      | `Tabs`（已有），两个面板各自 TablePro / ChartPro                            |
| 子图切换按钮（价格偏差 / 持仓偏差等）                              | 同一图表换数据集                                                         | 系列级 `visibleWhen` / `seriesFilter`                                       |

### 1.3 目标

- **数据与结构都动态**：查询条件驱动接口，接口字段集合驱动列 / 系列结构。
- **常规场景可视化配置**：数据源 + 字段映射下拉，不写代码。
- **复杂场景模板兜底**：`columns` / `grids` 可以写成 `{{ }}` 表达式。
- **结构由前端生成**：接口只返回业务数据，不需要后端额外返回列 / 系列定义。
- **存量页面零变化**：新字段全部有默认值。

### 1.4 关键约束

`resolveConfig` 对 `config.props` 做**全量** `resolveExpressions`。逐项条件里的 `field`、`name`、`index` 是**运行期逐项变量**，如果在解析阶段被求值会提前变成 `undefined`。因此必须让这些条件表达式**原样到达组件**，由组件在渲染期用逐项 context 求值。

## 2. 总体设计

三层，自下而上：

```text
① 表达式引擎（packages/utils）
   resolveExpressions 支持 skipKeys → 条件表达式不被提前求值
   内置 contains / isEmpty 进引擎默认作用域

② 解析管线（packages/components/FreeRender）
   CONDITION_KEYS = visibleWhen / columnsFilter / seriesFilter / groupFilter

③ 结构生成与逐项判定（packages/components/Scene/shared）
   visibility.ts：逐项 context + fail-open
   structure.ts ：字段采集 / auto 列 / 分组快照 / 长表透视

④ 组件与编辑器
   TablePro（static / auto / group）、ChartPro（static / auto / per-grid pivot）
   编辑器控件：ConditionInput / SceneFieldSelect / TableGroupsEditor / useSceneApiFields
```

核心思路：**「显示哪些项」交给逐项条件，「结构长什么样」交给结构模式**。两者正交——条件只做过滤，不改变生成规则。

## 3. 表达式引擎

### 3.1 `skipKeys`

```ts
resolveExpressions(value, context, options?: { skipKeys?: string[] })
```

- 对象分支命中 `skipKeys` 的 key **原样保留、不下钻**；
- 不传第三参时行为与现在完全一致（`requestArgs` / interceptor / transform / dispatcher 均不传）。

### 3.2 内置 helper

放进**引擎默认作用域**（不能只挂 `buildExpressionContext`：`events/dispatcher.ts` 解构 `{ apis, vars }` 会丢 helper，编辑器用空 context 校验会误报）。

| helper                        | 语义                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `contains(list, value, key?)` | 非数组返回 `false`；对象数组按第三参取字段比较（`contains(vars.units, field)` 直接可用） |
| `isEmpty(value)`              | `null / undefined / '' / 空数组 / 空对象` → `true`；`0`、`false` 不算空                  |

导出 `EXPRESSION_HELPERS` 供编辑器提示。

### 3.3 `resolveConfig`

```ts
export const CONDITION_KEYS = ['visibleWhen', 'columnsFilter', 'seriesFilter', 'groupFilter'];
config.props = resolveExpressions(config.props, baseContext, { skipKeys: CONDITION_KEYS });
```

解析顺序不变：`config.api` 注入 `data/loading/error` → `resolveExpressions` → `resolveBindingsDeep`。

> 不采用 `config.conditions`（属性面板的 `formData` 就是 `config.props`）或 `__bind`（会被 `resolveBindingsDeep` 吃掉）。

## 4. 逐项条件与可见性

### 4.1 工具（`Scene/shared/visibility.ts`，纯函数）

| 函数                                  | 语义                                                                                                    |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `buildItemContext(base, item, extra)` | 合并基础 context 与逐项字段                                                                             |
| `isItemVisible(when, context)`        | 空 / 非字符串 → 显示；布尔直接返回；`evaluateCondition` 结果 `undefined / null / '' / 0 / false` → 隐藏 |
| `passesFilter(filter, context)`       | 同上，用于整组过滤                                                                                      |

**fail-open**：只有**解析异常 / 调用非函数**才判为显示，并 `console.warn`（同一表达式只警告一次，口径同 `interceptors.ts` 的 `passWhen`）。语法写错不该让组件整块消失，编辑器负责提示。

### 4.2 逐项 context

`index` 用**过滤前**的序号，避免隐藏一项后后续条件抖动。

| 场景           | context                                                                                  |
| -------------- | ---------------------------------------------------------------------------------------- |
| 表格列         | `{ item, field, title, name: title, index, isSeq }`                                      |
| 表格分组       | `{ item, name, index }`（`name` = 交易单元名）                                           |
| 图表系列       | `{ item, field: field \|\| name, name, title: name, index, gridIndex, gridTitle, grid }` |
| pivot 生成系列 | 同上，`field` = 分组值，另加 `isPivot / seriesField / valueField`                        |

> context 里**不放** `value`（数据值），避免条件依赖具体数值导致的抖动与性能问题。

### 4.3 响应式

`buildExpressionContext(states)` 返回的是快照对象。组件在 `setup` 取 `useDataStore()`，在 `computed` 内**每次重建**，否则变量 / 接口数据变化不会触发重算（图表 `useECharts` 的 watch 也就收不到）。`Pagination.tsx` 是同一注册表里的先例。

### 4.4 常见写法

```text
指标切换（两套配置各挂一个）   {{ vars.metric === 'energy' }}
单元多选（未选 = 全部显示）     {{ isEmpty(vars.units) || contains(vars.units, field) }}
分组过滤                        {{ isEmpty(vars.units) || contains(vars.units, name) }}
```

⚠️ 不写 `isEmpty(...) ||` 时，变量为空会导致**全部隐藏**。编辑器里给出这段模板。

## 5. TablePro

### 5.1 结构模式

`columnsMode: 'static' | 'auto' | 'group'`，默认 `'static'`（存量页面零变化）。

### 5.2 `auto`（平铺动态列）

| 配置状态                 | 行为                                                        |
| ------------------------ | ----------------------------------------------------------- |
| 数据非空、`columns: []`  | 按数据字段全动态生成 `{ field, title: field }`              |
| 数据非空、`columns` 非空 | 按映射：顺序 + 覆盖样式；缺字段跳过；`type: 'seq'` 始终保留 |
| 数据为空、映射非空       | 展示映射本身（加载中表头不闪没）                            |
| 数据为空、映射为空       | 沿用上一次非空字段快照；没有快照则空表                      |

「空 = 全动态、非空 = 按映射」是刻意的双档设计：想让字段集变化时自动跟随就清空映射，想固定展示某几列就把它们配进映射。

### 5.3 `group`（分组表头，对应参照页「持仓对比」）

行是时间点，每个交易单元一组列，每组 N 个指标子列。

```json
{
  "columnsMode": "group",
  "columns": [{ "field": "time", "title": "日期", "fixed": "left" }],
  "groupSource": "units",
  "groupNameField": "name",
  "groupMetrics": [
    { "field": "holdingEnergy", "title": "持仓电量" },
    { "field": "avgPrice", "title": "持仓加权均价" },
    { "field": "holdingFee", "title": "持仓电费" },
    { "field": "loadRate", "title": "负荷率（%）" }
  ],
  "groupFilter": "{{ isEmpty(vars.units) || contains(vars.units, name) }}"
}
```

生成规则：

- 单元列表 = 各行 `groupSource` 的**并集**，按首次出现顺序；`groupSource` 是数组时元素取 `groupNameField`，是对象时 key 作单元名。
- `groupFilter` 逐组求值（context `{ item, name, index }`）；`configField[name].visible === false` 也整组隐藏。
- 每行扁平化一层：`__group_{i}__{metric.field}`（保留原行所有顶层标量字段；行对象为副本，vxe 写回 `id` 不污染源数据）。
- 列结构 = 前置列（**复用 `columns`**，见待确认项 3）+ 每个单元 `{ title: 单元名, children: groupMetrics.map(...) }`。
- `groupMetrics` 为空时取第一个单元对象的标量键（排除 `groupNameField`）。
- 数据为空时沿用上一次非空的分组快照（表头不闪没），新数据到达后更新。
- 生成结果**不写回** `props.columns`，否则会序列化进页面 JSON，切回 static 时出现幽灵列。

### 5.4 统一流水线

```text
Array.isArray(columns) 防御 → 候选列（生成 / 白名单 / 分组）
→ 丢弃数据中不存在的字段（seq 豁免）
→ configField[field].visible === false / column.visible === false 硬隐藏
→ visibleWhen（逐项，seq 也参与）
→ columnsFilter（整组，仅非 seq 且非 group 模式）
→ rawColumns 投影给 VxeGridWrap（递归保留 children / fixed / width / align / sortable / type / hidden）
```

防幽灵列：字段快照必须在 vxe 渲染**之前**采集（`toRaw(rows[0])` + 只取一层标量键）。vxe 会按 `rowConfig.keyField`（默认 `id`）往行对象**写回** `id`，直接读响应式行会多出一列 `id`。

## 6. ChartPro

### 6.1 数据门控

```text
hasData = Array.isArray(extractListLoose(config.props.data, dataField))
```

填数 / X 轴 / `configField` 全部改由 `hasData` 门控；loading / error 覆盖层仍只按 `config.api.apiId` 判断（只有声明式接口注入才有这两个状态）。这样表达式绑定、字典注入、组合组件传入的 `data` 也能走字段映射。

### 6.2 结构模式

组件级 `seriesMode: 'static' | 'auto'`，默认 `'static'`。

**`auto`（宽表）多 grid 全局规则**（沿用并强化现有行为）：

- 任一 grid 有带 `field` 的系列 → 全局按映射：字段存在则保留（`name / type / yAxis / stack / color` 作覆盖），不存在丢弃；无 `field` 但 `data` 非空 → 静态叠加系列保留，`data` 为空 → 丢弃（避免空图例）；
- 所有 grid 都没有带 `field` 的系列 → 数值字段生成到**第一个 grid**，其余 grid 保持原样。

数值判定：`Number.isFinite(Number(v)) && v !== '' && v != null`，排除 `xField` 与 pivot 的 `seriesField / valueField`。

### 6.3 per-grid 透视（长表）

**pivot 按 grid 配置，不放组件级**：某 grid 同时有 `seriesField` + `valueField` → 该 grid 走透视，优先级高于组件级 `seriesMode`。

- 按 `seriesField` 的值分组生成系列（首次出现顺序），按 `xField` 对齐；
- 同 `(x, 组)` 多行按 **sum** 聚合（显式策略，写进文档）；缺失组合用 `null`（不用 `0`，缺口才是真实信息）；
- 生成系列 `{ field: 分组值, name: String(分组值), data, __pivot: true }`；`__pivot` 只存在于 computed 结果里，**不落库**；
- 填数阶段跳过 `__pivot` 系列（否则分组值被当成数值字段整段填 0）；
- 该 grid 里同 `field` / `name` 的静态系列作为**覆盖模板**（type / color / yAxis / stack / name），其 `data` 忽略；
- `configField` 继续按 `field`（= 分组值）匹配；多 grid 相同分组值共享显隐。

参照页「持仓对比」即两个 grid 各自 pivot：grid1 `valueField=loadRate`、grid2 `valueField=energy`，`seriesField=unit`、`xField=time`。

### 6.4 X 轴

- `xField` 有值且字段在数据里存在 → `rows.map(row => readField(row, xField) ?? '')`；
- 不再 `filter` 掉 null（会造成 series 与 X 轴长度错位）；
- `xField` 为空或字段不存在 → 行序号（1..n），避免「有数据没轴」。

### 6.5 统一流水线

```text
Array.isArray(grids/series) 防御 → 生成（pivot / auto）或白名单
→ 数值字段存在性校验
→ configField / series.visible 硬隐藏
→ visibleWhen（逐项）
→ seriesFilter（整组）
→ 填数（pivot 系列跳过）
```

表达式可能把 `grids` / `series` 求值成非数组，运行时统一兜底成空数组，不能崩。

## 7. 配置示例：复刻参照页

### 7.1 指标下拉切换表格列

```json
{
  "props": {
    "columns": [
      { "field": "time", "title": "时间" },
      { "field": "energy", "title": "电量", "visibleWhen": "{{ vars.metric === 'energy' }}" },
      { "field": "price", "title": "电价", "visibleWhen": "{{ vars.metric === 'energy' }}" },
      { "field": "power", "title": "功率", "visibleWhen": "{{ vars.metric === 'power' }}" }
    ]
  }
}
```

### 7.2 交易单元多选 → 分组表头

```json
{
  "props": {
    "columnsMode": "group",
    "columns": [{ "field": "time", "title": "日期" }],
    "groupSource": "units",
    "groupNameField": "name",
    "groupMetrics": [
      { "field": "energy", "title": "电量" },
      { "field": "price", "title": "价格" }
    ],
    "groupFilter": "{{ isEmpty(vars.units) || contains(vars.units, name) }}"
  }
}
```

### 7.3 交易单元多选 → 两条透视 grid

```json
{
  "props": {
    "xField": "time",
    "grids": [
      { "title": "持仓电量", "seriesField": "unit", "valueField": "energy", "series": [] },
      { "title": "加权均价", "seriesField": "unit", "valueField": "price", "series": [] }
    ]
  }
}
```

## 8. 编辑器控件

| 控件                        | 文件                                         | 说明                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConditionInput`            | 新增 `CustomRenderers/ConditionInput.tsx`    | 受控字符串输入，不做 `{{ }}` 归一化；「插入变量」浮层（变量树，**按光标位置插入**）；逐项 key 快捷片段（`field / name / index / gridIndex`）与 `contains(...)` / `isEmpty(...)`；校验：`evaluateCondition(text, { vars: {}, apis: {} })` try/catch 判「能否解析」，含 `{{` 但不匹配整串 `^\s*\{\{[\s\S]+?\}\}\s*$` 时提示「必须整串是表达式」（混写文本会被拼成字符串，恒为真） |
| `SceneFieldSelect`          | 新增 `CustomRenderers/SceneFieldSelect.tsx`  | 字段下拉，候选 + 手填（`filterable allowCreate`），当前值始终在选项里                                                                                                                                                                                                                                                                                                           |
| `useSceneApiFields`         | 新增 `composables/useSceneApiFields.ts`      | apiId 取自 `useEditorStore().selectElementMap?.config?.api?.apiId`；候选 = 契约出参 → live / mock 样例兜底；`sampleRows` 供「从数据推断」                                                                                                                                                                                                                                       |
| `TableGroupsEditor`         | 新增 `CustomRenderers/TableGroupsEditor.tsx` | `groupSource` / `groupNameField` 字段下拉；`groupMetrics` 增删拖拽（字段下拉 + 标题）；「从接口数据推断分组与指标」；`groupFilter`；生成表头的只读预览                                                                                                                                                                                                                          |
| `TableColumns`              | 改 `CustomRenderers/TableColumns.tsx`        | 接收整个 `formData`（需感知 `columnsMode`）；每列「显示条件」；`columns` 为表达式时显示多行输入 +「改为静态列表」；auto 横幅 +「同步接口字段 / 清空映射」                                                                                                                                                                                                                       |
| `SeriesEditor`              | 改                                           | `defineComponent`；新增可选 `showFieldTools` / `showCondition`，**默认关闭**（旧版 `Charts/BarChart`、`ColumnChart`、`LineChart` 也注册了它，不能被污染）；`data` 含 `{{` 时原样保存为字符串                                                                                                                                                                                    |
| `ChartGridEditor`           | 改                                           | `defineComponent`；`grids` 非数组兜底；每 grid 增加 `seriesField` / `valueField`；透传上述两个开关                                                                                                                                                                                                                                                                              |
| `CustomRenderers/index.tsx` | 改                                           | 注册 `ConditionInput` / `TableGroupsEditor` / `SceneFieldSelect`；`TableColumns` 传 `formData`                                                                                                                                                                                                                                                                                  |

变量树插入复用 `CustomRenderers/FieldNameSelect/model/*`（`variableExpression` / `buildVariableNode`），**不另建** `variableTree.ts`。

## 9. 边界与不变项

- `configField` 语义不变，只控 `visible`；与 `visibleWhen` / 过滤表达式取**交集**。
- 普通图表（`Charts/LineChart` 等）与迷你图表（`Charts/TinyLine` / `TinyColumn`）只做字段级取数（`dataField` / `xField` / `yField` / `nameField` / `valueField` + 系列 `field`），与 `ChartPro` 共用 `packages/components/src/Charts/utils.ts` 的映射函数；多轴 / 分组 / 显隐等结构能力仍以 `ChartPro` 为准。绑定数据源后的加载 / 错误覆盖层也共用 `Charts/ChartApiOverlay`。
- 不新增 / 不修改 `ApiDefinition` 字段，不改数据加载链路，不改 `requestArgs`。
- 自动生成的结构**不写回**配置；页面 JSON 不被运行时结构污染。
- 分组模式只支持「行上分组源」：宽表（每个单元一组字段）请用 `auto` + 条件列，不做自动识别。
- 嵌套对象 / 数组字段不生成平铺列（会渲染成 `[object Object]`）。
- 旁路系统只保证「不崩」：`contract/src/consume.ts` 把 `groupSource / groupMetrics`、`grid.seriesField / valueField` 记为消费点；`page-inspector` 扫 `JSON.stringify(config.props)`，条件里的 `vars.x` 天然可见；`auto` 全动态**不做**字段级血缘。
- `columns` / `grids` / `series` 在运行时与编辑器里都要 `Array.isArray` 防御。

## 10. 改动清单

| 文件                                                                                                      | 改动                                                                                                                           |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `packages/utils/src/expression.ts`                                                                        | `EXPRESSION_HELPERS`（`contains` / `isEmpty`）进默认作用域；`resolveExpressions` 支持 `skipKeys`                               |
| `packages/utils/src/index.ts`                                                                             | 导出 `EXPRESSION_HELPERS` / `ResolveExpressionsOptions`                                                                        |
| `packages/components/src/FreeRender/resolveConfig.ts`                                                     | 导出 `CONDITION_KEYS`，解析时传 `skipKeys`                                                                                     |
| 新增 `packages/components/src/Scene/shared/visibility.ts`                                                 | 逐项 context / `isItemVisible` / `passesFilter`（fail-open，只 warn 一次）                                                     |
| 新增 `packages/components/src/Scene/shared/structure.ts`                                                  | 字段采集 / 数值判断 / `buildAutoColumns` / 分组快照 / `flattenGroupRows` / `buildPivotSeries`（纯函数，无 vxe / echarts 依赖） |
| `packages/components/src/index.ts`                                                                        | 导出上述纯函数与类型（editor 复用同一套判定）                                                                                  |
| `packages/components/src/Scene/TablePro/TablePro.tsx`                                                     | `columnsMode`（static / auto / group）、字段快照、统一流水线                                                                   |
| `packages/components/src/Scene/TablePro/Schema.ts`                                                        | `columnsMode`、`columnsFilter`、`groupSettings`（分组编辑）及默认值                                                            |
| `packages/components/src/Scene/ChartPro/ChartPro.tsx`                                                     | `hasData` 门控、`seriesMode`、per-grid pivot、X 轴容错、逐系列条件、非数组防御                                                 |
| `packages/components/src/Scene/ChartPro/Schema.ts`                                                        | `seriesMode`、`seriesFilter`、`xField` 改字段下拉                                                                              |
| 新增 `apps/editor/src/composables/useSceneApiFields.ts`                                                   | 候选字段（契约 → live / mock）                                                                                                 |
| 新增 `apps/editor/src/components/CustomRenderers/{ConditionInput,SceneFieldSelect,TableGroupsEditor}.tsx` | 条件输入 / 字段下拉 / 分组编辑                                                                                                 |
| `apps/editor/src/components/CustomRenderers/{TableColumns,SeriesEditor,ChartGridEditor,index}.tsx`        | 见第 8 节                                                                                                                      |

## 11. 交付顺序

1. 表达式引擎 → `resolveConfig` → `visibility.ts` / `structure.ts`。
2. TablePro（auto / group）→ ChartPro（auto / pivot）。
3. 编辑器控件（`ConditionInput` → `SceneFieldSelect` → `TableGroupsEditor` → 三个既有编辑器改造）。
4. 更新本文档为「已实现」，补验证记录。

## 12. 验证计划

- 静态检查（ESLint 当前不可用，用 prettier）：`pnpm --filter @free-code/utils --filter @free-code/components --filter editor typecheck`。
- 运行时 CDP 探针 `probe-dynamic-structure.mjs`（渲染器 9540，直接挂 `FreeRender`）：
  1. `resolveConfig` 保留 `visibleWhen / columnsFilter / seriesFilter / groupFilter` 原文；
  2. 指标切换：表格列与图表系列互换，全程无接口请求；
  3. 语法错误的 `visibleWhen` → fail-open（仍显示）；
  4. `auto` 列按数据字段生成、无重复幽灵列、行数正确；
  5. 分组表头 + `groupFilter` 增减分组；数据清空后保留上次快照；
  6. 图表 `auto` + `seriesFilter`：选 2 个单元出 2 条系列；
  7. per-grid 透视：每单元一条线、按时间对齐、缺失不填 0、`configField` 整组隐藏；
  8. 结构表达式返回非数组 → 不崩；
  9. 运行时无异常。
- 编辑器探针 `probe-dynamic-editor.mjs`（9538）：控件可编译、语法错误提示、混写文本提示、合法条件无提示、变量按光标插入、快捷片段齐全。
- 回归：存量静态 `TablePro` / `ChartPro`（无新字段）外观与行为不变；旧版图表系列面板不变；既有探针（`probe-tree` / `probe-ui` / `probe-field-tree` / `probe-pagination-events`）复跑。

## 13. 评审待确认

1. **默认列 `[{ field: 'id' }]`**：切到 `auto` 后它会变成「只映射 id」的白名单。方案是保留默认外观，靠横幅 +「清空映射」引导；若希望 auto 默认全列，可把新建表格默认改成 `columns: []`（影响新拖入表格外观）。
2. **加载期间保留上一次字段快照**：方案保留（表头不闪没）；若要求「数据为空即无结构」，可去掉快照。
3. **`group` 模式的前置列**：方案**复用 `columns`**（属性面板已有的「表格列」就是前置列），`groupLeadingColumns` 仅作历史兼容；备选是新增独立配置项，会与现有面板重复。
4. **pivot 聚合策略固定为 sum**：参照页是「一行一个时间点的宽表」，sum 只用于同 `(x, 组)` 多行的兜底。若需要 avg / max，可后续加 `aggregate` 字段。
5. **逐项条件语法错误 fail-open**：优先保证「不整块消失」，靠编辑器校验提示。若希望严格（异常即隐藏），改动只在 `isItemVisible`。
6. **`contains` / `isEmpty` 进引擎默认作用域**：意味着任意表达式都能直接调用；备选是只挂到 `buildExpressionContext`（事件派发器会丢，编辑器空 context 校验会误报，不推荐）。
