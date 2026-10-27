# 业务表格 / 业务图表的列与系列动态化

> 面向：前端（组件运行时 / 编辑器） / 产品设计
> **状态：设计稿，待评审（2026-10-27）。** 评审通过后再动代码。
> 关联：`packages/components/src/Scene/TablePro`、`packages/components/src/Scene/ChartPro`、
> `packages/components/src/FreeRender/resolveConfig.ts`（数据注入与表达式求值）、
> `apps/editor/src/components/CustomRenderers`（属性面板控件）、`packages/contract`（字段候选）。
> 数据加载与查询条件的既有链路见 [datasource-autoload-params.md](./datasource-autoload-params.md)。

## 1. 要解决的问题

`TablePro` 的列（`columns`）和 `ChartPro` 的系列（`grids[].series`）目前都是**静态配置**：
接口只负责填数，返回的字段集合一变，就得回编辑器改一次配置。

典型场景：

```text
查询条件 = 「按日」 → 接口返回 { list: [{ date, sales, orders }] }
查询条件 = 「按月」 → 接口返回 { list: [{ month, sales, orders, refund }] }
查询条件 = 「按区域」→ 接口返回 { list: [{ region, target, actual, rate }] }
```

同一张表 / 同一个图表需要跟着返回字段自动变列、变系列；同时仍要支持「只展示固定的几列」「把某个字段固定成折线 / 右轴」这类人工控制。

目标：

- **数据与结构都动态**：查询条件驱动接口，接口字段集合驱动列 / 系列结构。
- **常规场景可视化配置**：数据源 + 字段映射下拉，不写代码。
- **复杂场景模板兜底**：`columns` / `grids` 可以写成 `{{ }}` 表达式（运行时已支持）。
- **结构由前端生成**：接口只返回业务数据，不需要后端额外返回列 / 系列定义。

## 2. 核心概念：结构模式

`TablePro` 新增 `columnsMode`，`ChartPro` 新增 `seriesMode`，取值 `'static' | 'auto'`，默认 `'static'`。

> 存量页面没有这两个字段，行为与现在完全一致。

`auto` 模式下，**现有配置数组同时充当映射表**：数组顺序决定展示顺序，数组项的样式字段作为覆盖。

| 配置状态 | 行为 |
| --- | --- |
| 数据非空、映射为空 | **全动态**：数据里有哪些字段，就生成哪些列 / 系列 |
| 数据非空、映射非空 | **按映射**：只展示映射中、且数据里存在的字段；顺序按映射 |
| 数据为空、映射非空 | 直接展示映射结构（加载中 / 空结果时表头不闪没） |
| 数据为空、映射为空 | 无结构（空表 / 空图） |

「空 = 全动态、非空 = 按映射」是刻意的双档设计：

- 想让字段集合变化时自动跟随 → 清空映射；
- 想固定展示某几列 / 某些系列 → 把它们配进映射。

## 3. TablePro 规则

### 3.1 生成规则

- 数据行来自 `config.props.data` + `dataField`（与现状一致）。
- `columnsMode: 'auto'` 时：

```text
columns: []                         → 按数据字段生成 [{ field, title: field }, ...]
columns: [{ field: 'sales', ... }]  → 只展示 sales（若数据里存在），应用 title/width/align/sortable/fixed/type/visible
```

- `type: 'seq'`（序号列）是结构列，不消费数据字段，**始终保留**。
- 映射项字段在数据里不存在 → 该列不渲染；全部不匹配时回退映射本身（表头仍在，便于排查）。
- 自动生成的列不带 `visible` 字段；`configField[field].visible === false` 与 `column.visible === false` 的隐藏逻辑原样复用。

### 3.2 配置示例

全动态：

```json
{
  "type": "TablePro",
  "config": {
    "api": { "apiId": "salesApi" },
    "props": {
      "columnsMode": "auto",
      "dataField": "list",
      "columns": []
    }
  }
}
```

按映射（固定列 + 覆盖样式）：

```json
{
  "props": {
    "columnsMode": "auto",
    "dataField": "list",
    "columns": [
      { "type": "seq", "title": "#", "width": 60 },
      { "field": "month", "title": "月份", "width": 100, "fixed": "left" },
      { "field": "sales", "title": "销售额", "sortable": true, "align": "right" },
      { "field": "refund", "title": "退款", "visible": false }
    ]
  }
}
```

### 3.3 实现要点

- `columns` 先做 `Array.isArray` 防御。
- 字段名快照在 vxe 渲染**之前**采集（`toRaw` + 只取一层标量键）：vxe 会按 `rowConfig.keyField`（默认 `id`）给缺 key 的行**写回** `id`，直接读响应式行会多出幽灵 `id` 列。
- 刷新 loading 期间保留上一次非空字段快照，避免表头闪没；新数据到达后按新字段更新。
- 生成结果仍经过现有 `rawColumns` 投影，不改变 vxe 列字段约定。

## 4. ChartPro 规则（多 grid 用全局规则）

### 4.1 生成规则

多 grid 下不能「每个 grid 各自回填全部数值字段」，否则多个 grid 会重复生成同一批系列。规则：

**任意 grid 的 `series` 中存在带 `field` 的项 → 全局进入映射模式：**

- 带 `field` 且字段在数据里存在 → 保留（`name / type / yAxis / stack / color` 作为覆盖）；
- 带 `field` 但字段不存在 → 丢弃；
- 不带 `field` 且 `data` 非空 → 作为静态叠加系列保留；
- 不带 `field` 且 `data` 为空 → 丢弃（避免空图例）；
- 没有任何 field 映射的 grid 保持原样，不自动生成。

**所有 grid 都没有带 `field` 的系列 → 全动态：**

- 把数据中全部数值字段（排除 `xField`）生成到**第一个 grid**，其余 grid 保持原样。

**数据为空** → 保持原配置（静态 series 仍可见）。

### 4.2 X 轴

- `xField` 有值且字段存在 → `list.map(row => row[xField] ?? '')`。
- 不再 `filter` 掉 null（会造成 series 与 X 轴长度错位）。
- `xField` 为空或字段不存在 → 使用行序号（1..n），避免「有数据没轴」。

### 4.3 数据判定放宽

目前 `hasApi = !!config.api.apiId` 同时门控填数、X 轴映射和 `configField` 显隐。
改为 `hasData = Array.isArray(extractList(config.props.data, dataField))`：

- 表达式绑定、字典注入、组合组件传入的 `data` 也能走字段映射；
- loading / error 覆盖层仍只按 `apiId` 判断（只有声明式接口注入才有这两个状态）。

### 4.4 配置示例

全动态（单 grid）：

```json
{
  "type": "ChartPro",
  "config": {
    "api": { "apiId": "salesApi" },
    "props": {
      "seriesMode": "auto",
      "dataField": "list",
      "xField": "month",
      "grids": [{ "title": "销售趋势", "series": [] }]
    }
  }
}
```

按映射（多 grid 各取一部分）：

```json
{
  "props": {
    "seriesMode": "auto",
    "xField": "month",
    "grids": [
      { "title": "金额", "series": [{ "field": "sales", "name": "销售额", "type": "bar", "yAxis": "left" }] },
      { "title": "增长率", "series": [{ "field": "growth", "name": "增长率", "type": "line", "yAxis": "right" }] }
    ]
  }
}
```

## 5. 模板兜底（表达式 / JSON）

运行时**零改动**：`resolveConfig` 先注入 `data`，再对 `config.props` 做 `resolveExpressions`。整串 `{{ expr }}` 会返回任意类型，因此下面写法现在就能跑：

```json
{ "props": { "columns": "{{ apis.salesApi.data.columns }}" } }
```

```json
{
  "props": {
    "grids": "{{ vars.viewMode === 'month' ? vars.monthGrids : vars.dayGrids }}"
  }
}
```

限制（需要在编辑器提示中写明）：

- 表达式拿到的是 `config.api` 的**原始响应**，看不到 `sourceField` / `transforms` 处理后的数据；
- 表达式返回的数组元素**不会**再被递归求值，必须一次性返回最终数组；
- 返回非数组时组件不能崩（运行时做 `Array.isArray` 防御，编辑器显示提示而不是报错）。

## 6. 编辑器交互

### 6.1 候选字段来源

自定义渲染器只能拿到 `config.props`，拿不到 `config.api`，因此 apiId 从 `useEditorStore().selectElementMap?.config?.api?.apiId` 取。

候选优先级：

1. 已加载数据 + `dataField` 提取到的真实行字段；
2. 已加载数据本身是数组；
3. `contract` 的行容器字段（`items.properties`，带类型，数值判断最准）；
4. `mockData` / 静态数据经 `inferSampleResponse` 推断；
5. 最后才 `contractCandidatesOf`（会混入 `total` 等顶层标量，只作兜底）。

### 6.2 表格列

- `columnsMode: 'auto'` 时显示横幅：**「列表非空 = 白名单；清空 = 按接口全部字段生成」**。
- 提供「同步接口字段」（把候选字段追加为映射项，保留已有顺序与配置）与「清空映射」。
- 「字段名」改为可筛选下拉（候选 + 允许手填），支持从接口字段直接选。
- `columns` 是字符串（表达式）时：显示多行输入框 + 提示 + 「改为静态列表」，不再按数组 `.map` 崩掉。

### 6.3 图表系列

- 每个 grid 提供「从接口数值字段生成系列」「清空映射（恢复全自动）」。
- 「数据字段」改为可筛选下拉；「数据」输入包含 `{{` 时原样保存为字符串（不再按逗号切分 `Number` 化）。
- `grids` 是字符串时同样显示表达式编辑框。

### 6.4 复用边界

`SeriesEditor` 也被旧版 `Charts/BarChart | ColumnChart | LineChart` 复用，新 UI 必须由 ChartPro 显式传参开启；未传参时保持原样。

## 7. 改动清单

| 文件 | 改动 |
| --- | --- |
| 新增 `packages/components/src/Scene/structure.ts` | 字段收集 / 数值判断 / `buildAutoColumns` / `buildAutoSeries`（纯函数，无 vxe/echarts 依赖） |
| `packages/components/src/index.ts` | 导出上面的纯函数（editor 复用同一套判定） |
| `packages/components/src/Scene/TablePro/TablePro.tsx` | `columnsMode: 'auto'`、字段快照、复用 `configField` 显隐 |
| `packages/components/src/Scene/ChartPro/ChartPro.tsx` | `seriesMode: 'auto'` 全局规则、`hasData` 门控、X 轴与数组防御 |
| `packages/components/src/Scene/TablePro/Schema.ts` | 新增 `columnsMode` Select，默认 `'static'` |
| `packages/components/src/Scene/ChartPro/Schema.ts` | 新增 `seriesMode` Select；`xField` 改为字段下拉；默认 `'static'` |
| 新增 `apps/editor/src/composables/useSceneApiFields.ts` | 候选字段（live → contract → sample） |
| 新增 `apps/editor/src/components/CustomRenderers/SceneFieldSelect.tsx` | 字段下拉（候选 + 手填） |
| 新增 `apps/editor/src/components/CustomRenderers/ExpressionStructureEditor.tsx` | 字符串结构的编辑框与提示 |
| `apps/editor/src/components/CustomRenderers/TableColumns.tsx` | 字符串兜底、auto 横幅、同步 / 清空映射、字段下拉 |
| `apps/editor/src/components/CustomRenderers/ChartGridEditor.tsx` | 改为 `defineComponent`、字符串兜底、生成系列 |
| `apps/editor/src/components/CustomRenderers/SeriesEditor.tsx` | 改为 `defineComponent`、可选字段工具、表达式数据保护 |
| `apps/editor/src/components/CustomRenderers/index.tsx` | 注册新控件、传 `formData` |

不新增 / 不修改 `ApiDefinition` 字段，不改数据加载链路，不改 `resolveConfig`。

## 8. 边界与不变项

- `configField` 语义不变，只控制 visible。
- 普通图表（`Charts/LineChart` 等）不改：它们不读取 `props.data`；数据驱动图表以 `ChartPro` 为准。
- 旁路系统本期只保证「不崩」：`scanConsumedPoints` 已有 `Array.isArray` 防御；`flow` 的 data-mapping 在无目标时保留粗粒度边；`page-inspector` 扫描的是 `JSON.stringify(config.props)`，字符串表达式反而能被识别。auto 模式下不做字段级血缘反推。
- 嵌套对象 / 数组字段不生成列（会渲染成 `[object Object]`）。

## 9. 验证计划

- 静态检查：`pnpm --filter @free-code/components --filter editor typecheck` + `prettier --check`。
- 新增 CDP 探针 `probe-dynamic-structure.mjs`，覆盖：
  1. 表格全动态（字段集变化后表头跟随）；
  2. 表格按映射（子集、顺序、覆盖样式、`seq` 列、缺字段跳过）；
  3. 表达式列 / 系列（返回数组、返回非数组不崩）；
  4. 图表全动态（数值字段成系列、X 轴正确、`xField` 缺失回退序号）；
  5. 图表多 grid（映射不重复生成、全无映射只生成第一个 grid）；
  6. `configField` 显隐对自动生成结构生效；
  7. 编辑器字符串结构出现输入框不崩；auto 模式出现同步 / 清空按钮。
- 回归：存量静态 `TablePro` / `ChartPro`（无 `columnsMode/seriesMode`）外观与行为不变；旧版图表系列编辑 UI 不变；既有探针复跑。

## 10. 评审待确认

1. **默认列 `[{ field: 'id' }]` 是否保留？** 方案：保留（不改新建表格的默认外观）；切到 auto 后它会变成「只映射 id」的白名单，靠横幅提示 +「清空映射」解决。若希望 auto 默认全列，可改成新组件默认 `columns: []`（影响新拖入表格的外观）。
2. **加载期间是否保留上一次字段快照？** 方案：保留（表头不闪没），新数据到达后更新。若希望严格遵守「数据为空即无结构」，可去掉快照缓存。
3. **多 grid 的全局映射规则**（有 field 映射时其它 grid 不自动生成）是否符合预期？备选：每个 grid 各自过滤，容易重复系列，不推荐。
