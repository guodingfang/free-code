# 结构脚本：用代码按页面变量生成表格列 / 图表结构

> 面向：使用编辑器配置页面的开发者（实施 / 交付）
> 关联实现：`packages/utils/src/structureScript.ts`（执行器）、
> `packages/components/src/FreeRender/structure.ts`（接入点）、
> `packages/ui/src/StructureScript/`（公共控件：编辑器弹窗 + 上下文参考）、
> `apps/editor/src/components/CustomRenderers/StructureScriptField.tsx`（编辑器适配：收集上下文、写回 props）。

## 1. 它解决什么问题

`TablePro` 的列（`columns`）和 `ChartPro` 的图表（`grids`）默认只能可视化配置。当结构要随页面变量变化时（例如页面变量 `isPrice` 为 false 时隐藏所有价格类列 / 系列，或者在两套结构之间切换），可视化配置表达不出来，只能做两套组件再显隐。

**结构脚本**让你写一段 JavaScript 来决定这些结构：脚本返回什么数组，组件就用什么结构。可视化配置仍然保留，作为脚本的初始样板（`base`）和出错时的兜底。

| 组件 | 脚本字段 | 启停开关 | 返回值的含义 |
| --- | --- | --- | --- |
| TablePro | `columnsScript` | `columnsScriptEnabled` | 等价于 `columns`（列数组） |
| ChartPro | `gridsScript` | `gridsScriptEnabled` | 等价于 `grids`（图表数组） |

在属性面板的「列配置」（表格）/「图表数据」（图表）区块末尾有「结构脚本」，点「编辑脚本」即可编写。脚本前面有一个启停开关：

- **启用**：按脚本生成结构；
- **停用**：脚本源码原样保留，但**不执行**，完全走可视化配置 —— 用来临时对比两套结构，或排查「是不是脚本的问题」；
- **留空**（没有脚本）：开关不可点，等同未启用。

启停状态存成 `columnsScriptEnabled / gridsScriptEnabled`，缺省（老页面没有这个键）视为启用。首次保存一段新脚本会自动落到启用态；已经显式停用的脚本，改完保存后仍保持停用，需要手动打开开关。

脚本有两种写法，**求值结果 / 返回结果就是最终的列数组（或图表数组）**，任选其一：

```js
// ① 表达式（推荐，最直观）：整段代码算出来的数组就是结构，不需要写 return
vars.isPrice > 0
  ? [
      { field: 'timeAxis', title: '日期', width: 160, align: 'center' },
      { field: 'cc', title: '持仓电费（元）', minWidth: 100 },
    ]
  : [
      { field: 'ccsdn', title: '日前电费差（元）', minWidth: 100 },
      { field: 'ce', title: '持仓电量（MWh）', minWidth: 100 },
    ]
```

```js
// ② 函数体：需要 if / else、临时变量时用，记得 return
const PRICE_FIELDS = ['cap', 'dnap'];
if (!vars.isPrice) return base.filter((column) => !PRICE_FIELDS.includes(column.field));
return base;
```

> 表达式形式不需要 `return`，结尾的分号可有可无；一旦写了 `return` / `const` / `if`，就按函数体执行。

## 2. 执行时机

运行时对每个组件的解析顺序是：

```text
1. 数据注入（config.api → props.data / loading / error）
2. 表达式求值（props 里的 {{ vars.xxx }}）
3. 属性绑定解析
4. 结构脚本 ← 在这里
5. 组件内部：按 dataField / field 填数 → configField 显隐过滤 → 白名单投影 → 渲染
```

由此得到几条重要结论：

- 脚本拿到的 `base` 是**已解析**的可视化配置（`{{ }}` 已替换），直接返回它不会残留表达式；
- 脚本在 `configField` 显隐过滤**之前**执行：脚本删掉的项不会再出现在结果里，`configField` 里标 `visible: false` 的项仍会被隐藏；
- 脚本只决定「有哪些项」，**不负责取数**：图表系列配了 `field` 仍会按接口行数据填数；想保留脚本自带的静态 `data`，就不要给这个系列配 `field`；
- 表格列仍走现有字段白名单（`field / title / width / minWidth / align / sortable / fixed / type / visible`），`children` 等字段会被忽略。

脚本会在数据到达、变量变化、属性被编辑时重新执行 —— 请把它写成**纯函数**：只读 `ctx`，不要发请求、不要改全局状态。

## 3. 上下文 ctx

脚本里可以直接使用下面这些名字（等价于 `ctx.vars` 等写法）：

| 名字 | 内容 |
| --- | --- |
| `vars` | 页面变量当前值。`vars.isPrice` 读的就是变量 `isPrice`（响应式：它变，脚本重算） |
| `apis` | 所有数据源状态：`{ [apiId]: { data, loading, error, rawData } }` |
| `data` | 当前组件 `props.data`（接口 / 字典注入后的返回体） |
| `rows` | 按 `dataField` 从 `data` 里取出的数据行数组；取不到时为 `undefined` |
| `base` | 可视化配置的结构（列数组 / 图表数组），可用来派生 |
| `props` | 当前组件解析后的其它 props（建议只读） |

> 脚本会被包成 `with (ctx) { … }` 执行。写了 `ctx` 里没有的名字时会落到全局作用域
> （`name` / `location` / `status` 会命中 `window.*`，而不是报错），所以请统一用
> `vars. / rows. / base` 这类显式写法。

## 4. 示例

### 4.1 图表：`isPrice` 关闭时去掉价格类系列

页面上的「持仓量价分析」图表原本有 5 个系列（`cap` 持仓加权均价、`dnap` 日前节点均价、`ce` 持仓电量、`re` 实际发电量、`fe` 原始发电量预测）：

```js
// 表达式：价格关闭时，把 base 里的价格系列过滤掉
vars.isPrice
  ? base
  : base.map((grid) => ({
      ...grid,
      series: (grid.series || []).filter((series) => !['cap', 'dnap'].includes(series.field)),
    }))
```

（需要「系列被清空的图表也一并去掉」时，用函数体写法：`return base.map(...).filter((grid) => grid.series && grid.series.length);`）

### 4.2 表格：`isPrice` 关闭时去掉价格类列

11 列的表格（`timeAxis, cc, ccsdn, ce, re, fe, cap, dnap, rnap, csdnap, feCeDeviation`）：

```js
// 表达式：价格关闭时去掉价格类列，其余原样
vars.isPrice
  ? base
  : base.filter((column) => !['cap', 'dnap', 'rnap', 'csdnap', 'feCeDeviation'].includes(column.field))
```

### 4.3 改标题 / 改宽度

```js
return base.map((column) =>
  column.field === 'timeAxis' ? { ...column, title: '时间', width: 140 } : column,
);
```

### 4.4 按变量切换两套结构

```js
const PRICE_FIELDS = ['cap', 'dnap', 'rnap', 'csdnap', 'feCeDeviation'];

if (vars.isPrice) {
  return base.map((column) => ({ ...column, title: column.title }));
}
return base
  .filter((column) => !PRICE_FIELDS.includes(column.field))
  .map((column) => ({ ...column, title: `${column.title}（电量）` }));
```

### 4.5 新增系列 / 新增列

```js
return base.map((grid) => ({
  ...grid,
  series: [
    ...(grid.series || []),
    // 有 field 才会按接口行数据填数
    { name: '价差', type: 'line', field: 'feCeDeviation', yAxis: 'right' },
  ],
}));
```

```js
return [
  ...base,
  // 表格新增列：field 必须存在于数据行里，否则显示空列
  { field: 'ccsdn', title: 'CCSDN', width: 120, align: 'right' },
];
```

### 4.6 用行数据决定（数据驱动，而不是变量驱动）

```js
// 只保留数据里确实有值的系列
if (!rows || !rows.length) return base;
const keys = new Set(Object.keys(rows[0]));

return base.map((grid) => ({
  ...grid,
  series: (grid.series || []).filter((series) => !series.field || keys.has(series.field)),
}));
```

## 5. 出错时会怎样

| 情况 | 行为 |
| --- | --- |
| 停用（`*ScriptEnabled: false`） | 脚本不编译、不执行，直接用可视化配置；源码仍保留在页面数据里 |
| 语法错误 / 运行抛错 | 控制台 warn 一条（同一段脚本只提示一次），当次使用可视化配置，页面不崩 |
| 返回值不是数组（含 `async` 返回 Promise） | 同上 |
| 返回 `[]` | 合法：结构清空 |
| 返回的数组里混有 `null` / 标量 | 组件会过滤掉非对象项，不抛错 |

「列配置」/「图表数据」里的结构脚本会显示状态：`未启用` / `已停用` / `已启用 · 返回 N 项` / `有错误`；弹窗里能看到语法错误与试运行结果。

## 6. 限制

- **同步执行**：不支持 `async` / `await`，返回值必须是数组；
- 只生成结构，不接管 `dataField / xField / configField / 样式 / 事件`；
- `base` 是深拷贝，脚本就地修改它不会写回页面数据（但会改变本脚本后续使用的值，建议仍然用 `map / filter` 返回新数组）；
- `rows` 是数组副本，元素对象仍是接口数据的引用，请只读；
- 脚本会在每次重算时执行，`rows` 很大时避免 O(n²) 遍历；
- 编辑器画布与运行时共用同一套解析链，所以**打开页面时脚本就会执行**。

## 7. 安全与部署

> ⚠️ **脚本不是沙箱。** 它通过 `new Function` 以页面权限执行，可以访问 `window`、`fetch`、
> `document`、`localStorage`。只有可信的页面配置者才能写脚本；打开来源不明的页面数据时，
> 其中的脚本会在编辑器里真实执行。不要把结构脚本当成权限边界。

- 脚本源码与启停开关以普通键存放在页面 JSON 的 `config.props.columnsScript / columnsScriptEnabled`（图表为 `gridsScript / gridsScriptEnabled`）里，跟着页面导入导出、撤销重做一起走。
- 仓库内没有 CSP；如果部署侧（网关 / 静态服务）配置了 `script-src 'self'` 且没有 `'unsafe-eval'`，`new Function` 会抛 `EvalError` —— 运行时回退可视化配置并在控制台告警，页面不会白屏，但脚本全部失效。需要该能力时在部署侧放行 `'unsafe-eval'`。
- 没有超时控制：`while (true) {}` 会卡住页面（编辑器和运行时都会）。

## 8. 调试

1. 「列配置」/「图表数据」里的结构脚本区块看状态：`已启用 · 返回 N 项` / `已停用` / `语法错误：…` / `运行错误：…`；
2. 弹窗右侧可以直接点选页面变量、数据行字段、`base` 等插入到光标处；
3. 控制台过滤 `[structure-script]` 查看运行期告警（同一错误只打一次）；
4. 脚本里可以写 `console.log`，输出在浏览器控制台。
