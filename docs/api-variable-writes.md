# 接口出参写入页面变量（variableWrites）

> 面向：前端（数据引擎 / 编辑器） / 产品设计
> **状态：已实现（2026-10-27）。** 页面接口弹窗「出参」Tab 可以配置多条「返回数据 → 页面变量」映射：
> 从响应 `data` 里取某个字段，写进页面变量的整个值或其中某个字段。
> 关联：`packages/types/src/index.ts`（`VariableWriteRule`）、
> `packages/store/src/modules/data.ts`（运行时写入）、`packages/store/src/modules/page.ts`（reference 保留）、
> `apps/editor/src/components/VariableWriteEditor.tsx`（行编辑器）、
> `apps/editor/src/views/editor/components/LeftPanel/components/PageInterface/ApiDialog.tsx`（配置入口与保存）、
> `apps/editor/src/views/editor/components/LeftPanel/components/PageInterface/index.tsx`（列表徽标）、
> `packages/page-inspector/src/analyze/issues.ts` 与 `dependencies.ts`（体检提示）。
> 请求侧的同级模型见 [datasource-autoload-params.md](./datasource-autoload-params.md)。

## 1. 要解决的问题

接口成功后，返回的 `data` 往往一部分给组件消费（`states[id].data`），另一部分需要落进页面变量
供别处使用。典型场景：

```text
返回 data: { page: 3, total: 99, pageSize: 20, records: [...] }
页面变量:  query = { page: 1, pageSize: 10 }      ← 只想更新 page / pageSize
           list = []                              ← 整个 records 整体覆盖
```

旧的单变量写法（`writeToVariable: true` + `variableName`）只能把整个 `data` 写进一个变量，
覆盖 `query` 时会把没返回的字段一起冲掉。现在的模型支持**字段级映射**，也可以继续整体写入。

## 2. 数据模型

```ts
interface VariableWriteRule {
  source?: string; // 从 data 取值的路径，留空 = 整个 data
  variable: string; // 目标页面变量名（必填）
  target?: string; // 变量内字段路径，留空 = 覆盖整个变量
}
```

`ApiDefinition.variableWrites?: VariableWriteRule[]`，按数组顺序执行（同一变量同一字段后写覆盖先写）。
旧的 `writeToVariable` / `variableName` 在类型上标 `@deprecated`，仅作存量兼容。

路径语法：

- `source` 走 lodash `get`，支持 `records[0].id`、`data.total` 这类路径；数组可以作为整体取（`records`）。
- `target` 走 lodash `toPath` + `set`，会沿路径补建对象。例如 `variable: 'query'`、`target: 'page'`
  等价于写 `variableStore.values.query.page = 3`。
- 不做表达式求值：`source` / `target` 是纯路径，不写 `{{ }}`。

## 3. 运行时

写入发生在 `useDataStore.load()` 内，位置在**解信封 + 后置拦截器之后**：

```text
dispatch() → result.data
  → applyAfter(after, data, raw, ctx)     # pick / replace / setColumn 等
  → apiState.data = finalData
  → variableWrites 逐条执行                 # 与组件消费到的是同一份数据
```

语义：

| 规则 | 行为 |
| --- | --- |
| `source` 留空 | 取整个 `finalData` |
| `target` 留空 | 整个变量覆盖写（`values[name] = value`） |
| `target` 非空 | 只更新该字段（`set(values, [name, ...path], value)`），其余字段保留 |
| `finalData === undefined` | 全部规则跳过（后置拦截器可能把数据置空） |
| `source` 取到 `undefined` | **该条跳过**，不把变量冲成 `undefined` |
| 单条写入抛错 | 只 `console.warn` 该条，不影响其余规则，也不写入 `apiState.error` |
| `variable` 为空 | 该条跳过 |

要点：

- 只有 `sourceType === 'api'` 且拿到数据才会写；失败回退 `mockData` 时会照常写入（与组件看到的一致）。
- 运行时直接写 `variableStore.values`，不校验变量是否已声明；已声明变量由 `syncVariables` / `reset`
  维护默认值。编辑器保存时会为不存在的变量自动补定义（见 §4）。
- 存量兼容：没有 `variableWrites` 时，`writeToVariable && variableName` 等价于唯一一条整体写入规则；
  两者同时存在时以 `variableWrites` 为准。

## 4. 编辑器交互（页面接口弹窗 →「出参」Tab）

```text
出参
└─ 数据写入页面变量
   取返回值 → 页面变量 · 变量内字段 · 删除
   [+ 添加写入]  [按同名补全 ▾]
   提示：可用返回字段：page / pageSize / total …；留空表示整个 data。
   提示：xxx 不存在，保存时按返回样例自动创建。
```

- **三列下拉，均可 `filterable + allow-create`**：可选项只是提示，路径 / 变量名都能直接手输。
  - 「取返回值」候选 = 响应样例的叶子路径 + 契约出参字段路径（合并去重，最多 200 条）。
    样例口径与契约推断一致：运行时已加载数据 → `mockData` → 静态 `data`（已解信封）。
  - 「页面变量」候选 = 当前页面变量；对象类型显示 `name（对象）`。
  - 「变量内字段」候选 = 该变量 `defaultValue` 的对象结构路径；标量变量为空（可手输）。
- **双向同名自动补全**：改「取返回值」时，若目标字段还空着，按最后一段同名在变量结构里找字段；
  改「页面变量」或「变量内字段」时同理反查来源。已经填过的一侧不会被覆盖。
- **「按同名补全 ▾」**：列出对象型变量，选中后把该变量默认值的每个字段按同名匹配到返回字段，
  批量生成行（如 `page → query.page`、`pageSize → query.pageSize`），并清掉该变量的整体写入行。
  重复点击幂等（已配好的行不重复添加）；一个字段都没匹配上时保留一行整体写入供手动补。
- **保存时**（`applyVariableWrites`）：
  - 行内 `variable` 为空的丢弃；按 `variable::target` 去重，后写的覆盖先写的。
  - 写入 `definition.variableWrites`，同时删除旧的 `writeToVariable` / `variableName`（一次性迁移）。
  - 规则清空 → 删除 `variableWrites`（不再写入）。
  - 目标变量不存在时按来源样例**自动创建**：整体写入取来源值的类型；字段写入落进同一份对象结构
    （`{ page: 0, pageSize: 0 }` 这类只取结构，不写真实响应值），描述为
    `由接口「x」返回数据自动创建`。已存在的变量不覆盖。
- **reference 数据源**：出参归属模块，编辑器只读；保存时 `applyVariableWrites` 直接跳过，
  不会因为表单草稿为空而误删页面上已有的 `variableWrites`。

## 5. 列表与页面体检

- 左侧接口列表：有写入规则时显示绿色徽标 `变量 · <首个变量> +N`，tooltip 列出全部变量与规则条数，
  点击直接打开「出参」Tab。多选态同样保留（批量清理时也要看清配置）。
- 页面体检：
  - 规则没有目标变量 → warning「接口回写变量未指定目标」。
  - 目标变量在页面里不存在 → warning「接口回写的变量不存在」（每条变量一条）。
  - 「依赖与引用」的接口 meta 追加 `回写变量 a、b`，列出全部写入目标（含缺失的，缺失由检查项兜住）。

## 6. 边界与取舍

- **规则是数据路径，不是表达式**：需要条件 / 转换请用出参契约或后置拦截器先加工，再写变量。
- **数组按整体处理**：样例路径下钻对象、数组视为叶子；不做「数组元素逐个映射」。
- **同一字段多规则**：运行时按顺序执行，后写覆盖；保存时按 `variable::target` 去重，落库即最终结果。
- **缺失来源不写**：`source` 取到 `undefined` 时跳过该条，避免把变量已有值冲掉；需要「清空」语义时
  请显式用后置拦截器或事件动作。
- **reference 的 `variableWrites` 是页面本地字段**：`_resolveReferences` 覆盖模块 wire 字段时显式保留
  （与 `contract` / `interceptorAfter` / `requestArgs` / `autoLoadElementId` 同类），刷新模块引用不会丢。
- **不做变量删除**：清空规则只是不再写；要删变量请到变量面板。

## 7. 验证记录

2026-10-27，无头 Chrome + CDP 连 editor dev server（`http://127.0.0.1:9538/editor/index`），
页面内直接驱动 store / 操作弹窗，stub 请求，不写真实后端：

| 场景 | 结果 |
| --- | --- |
| 运行时（11 项） | 字段级多规则、整体写入、来源缺失跳过、`finalData` 为 `undefined` 不写、后置拦截器加工后的数据才写入、存量 `writeToVariable` 兼容、单条异常不影响其余 |
| 出参弹窗 UI（28 项） | 初始无行；选变量 / 选来源双向同名自动补全；保存落库两条字段级映射且删除旧字段；已存在变量不重建；重开回显；「按同名补全」幂等；清空后一键补全生成 `page` / `pageSize`；新变量整体写入 / 字段写入保存时自动创建（类型与默认值种子正确）；列表徽标展示 |
| 列表行布局（11 项） | 名称不被徽标挤掉、徽标换到次行、备注保留、行高 ≤ 60px；多选态徽标与名称仍完整 |
| 页面体检（5 项） | 「接口回写的变量不存在」点名具体变量；依赖 meta 如实列出全部写入目标 |
| 回归（51 项） | 请求参数 / 自动加载 / 画布树既有探针全部通过 |

类型检查（`@free-code/types` / `@free-code/store` / `@free-code/page-inspector` / `editor`）与 Prettier 通过。
