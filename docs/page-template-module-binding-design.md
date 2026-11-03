# 页面模板与模块归属：设计草案

> 状态：设计稿，未实施。落地前需要先确认「需要后端配合」一节的契约变更。

## Context

页面模板（`/admin/templates`）当前只存一份 `PageSchema`，模板记录本身没有归属模块：

- 后端 `TemplateVO` 不返回 `moduleId`，`TemplateCreateDTO` / `TemplateUpdateDTO` / `TemplateCreatePageDTO` 也都没有这个字段；
- 前端 `TemplateItem` 类型里其实已经声明了 `/** 必归属模块；历史数据可能为空 */ moduleId?: string | null`，说明原本的模型就是「模板属于某个模块」，只是接口没落地；
- 用模板建页面时，新页面没有模块，于是所有「跟着页面模块走」的东西都会缺：模块环境（`baseUrl` / `apiPrefix` / `timeout` / `headers`）、模块 L1 拦截器、跟随模块的样式集。

同时，模板里的页面可能已经引入了模块资源：

- 字典：`PageDictRef.source = { mode: 'reference' | 'snapshot', moduleId }`，reference 模式不带 `items`，运行时按来源模块拉取；
- 变量：`PageVariable.source`，reference 模式按来源模块拉最新值；
- 数据源：`ApiDefinition.source`，reference 模式按来源模块拉定义，请求时也按来源模块取 env / L1；
- 样式集：页面 `styleSetIds` 是三态——`undefined` 跟随模块，`[]` 显式不使用，`string[]` 覆盖。

因此「模板没有模块」不是资源解析本身坏了，而是**页面模块缺失后，页面级配置与跟随模块的资源没有落点**。

本文档给出一种设计：把模板定义为「某个模块下的页面蓝本」，而不是「模块无关的页面片段」。

## 一、设计原则

1. **模板是模块内页面蓝本。** 模板记录归属模块（origin module），预览 / 编辑 / 实例化都以这个模块为默认上下文。
2. **模块无关的复用物是组合组件，不是页面模板。** 组合组件本来就要求必填归属模块（`apps/editor/src/views/editor/components/Editor/components/SaveCompositeDialog.tsx`），两者不要互相替代。
3. **资源不复制。** 已有 `source` 模型就是为「跨模块引用」设计的，模板只需要记录模块，不需要把字典条目、变量值、数据源定义塞进模板。
4. **跨模块使用是显式操作。** 默认在模板归属模块下实例化；要建到别的模块，必须让用户选，并明确资源策略。

## 二、现状与问题

### 2.1 资源解析不依赖页面模块

| 资源 | reference 模式 | snapshot 模式 | 无归属模块时 |
| --- | --- | --- | --- |
| 数据源 | `_resolveReferences` 按 `api.source.moduleId` 拉 `/dataSources/list`；请求时 `resolveRequestModuleId` 也优先用来源模块（`packages/store/src/modules/data/env.ts`） | 定义在 schema 里 | 可用；只有「自建接口」失去模块 env / L1 |
| 变量 | 按 `variable.source.moduleId` 拉 `/variables/list`（`packages/store/src/modules/page.ts`） | `defaultValue` 在 schema 里 | 可用；来源模块取不到时保留快照值 |
| 字典 | `dictStore.resolveReferences` 按 `dict.source.moduleId` 拉 `/dicts/list`（`packages/store/src/modules/dict.ts`） | `items` 在 schema 里 | 可用；来源模块取不到时收敛成空列表 |
| 样式集 | `styleSetIds === undefined` 跟页面模块 | 显式 id 保存在 schema | **无模块时没有样式集** |

### 2.2 页面无模块时真正会丢的

1. **样式集**：`styleSetIds` 为 `undefined` 时依赖页面模块；模板 schema 从原页面复制，保存时 `undefined` 被 JSON 丢掉，用模板建出的页面就没有主题样式集。
2. **页面自建接口**：`resolveRequestModuleId` 回落 `pageModuleId`，无模块时模块 env / L1 全部缺席，只剩页面级 `apiPrefix` / `env`。
3. **模块上下文只对 reference 项生效**：页面自建接口无法借用某个模块的出网配置。
4. **发布快照**：`/pages/published` 的 `module` 是单数，聚合回的 `dataSources / variables / dicts` 很可能只覆盖页面归属模块。无模块页面在匿名渲染时，引用项只能吃 schema 旧快照。**这一点需要后端确认。**

### 2.3 已知副作用（需要修）

`pageStore.setModuleContext` 在页面没有归属模块时，会把当前解析的模块直接设成页面归属模块（`packages/store/src/modules/page.ts` 的 `if (!this.moduleId)` 分支）。而 `_resolveReferences` 解析引用数据源前会 `refreshModuleContext(source.moduleId)`。

结果：打开一个无模块的模板页 → 第一个被解析的引用模块变成 `pageStore.moduleId` → 保存时 `$state` 里的 `moduleId` 落库（`apps/editor/src/layout/components/Header/usePageActions.ts`）→ 模板页被静默绑定到那个模块。

建议把「解析引用」和「归属模块」拆开：引用解析只写 envs / L1 / 名称，不回填 `pageStore.moduleId`；或给 `setModuleContext` 加 `adoptWhenMissing` 参数，`_resolveReferences` 传 `false`。

### 2.4 相关契约缺口

- `createPageFromTemplateApi` 只发 `{ id, author }`，而 `TemplateCreatePageDTO` 必填 `{ id, name }`（新页面名称），当前会回 1001（`apps/admin/src/api/modules/template.ts`）。
- 后端已有 `GET /templates/detail?id=` 与 `/templates/update`，但前端没有封装 detail，且 `updateTemplateApi` 的签名是 `Omit<UpdateDTO, 'id' | 'name'>`，改不了名称。
- 数据源没有业务 `code`，页面里的 `ApiDefinition.id` 就是模块数据源 id，跨模块重绑只能按 `name` 预匹配。

## 三、目标数据模型

```ts
// 模板记录
interface TemplateItem {
  id: string;
  name: string;
  description?: string;
  moduleId: string | null;   // 新增：模板归属模块（历史数据可空）
  moduleName?: string | null;
  author: string;
  schema: PageSchema;        // 内容蓝图，资源项仍带 source
}
```

后端对应变更：

| 契约 | 变更 |
| --- | --- |
| `TemplateVO` | 返回 `moduleId`，建议同时返回 `moduleName` 便于列表展示 |
| `TemplateCreateDTO` / `TemplateUpdateDTO` | 增加 `moduleId` |
| `TemplateCreatePageDTO` | 增加目标 `moduleId`（不传时由后端取模板模块） |
| `GenericListDTO`（模板列表） | 支持按 `moduleId` 过滤 |

短期后端未改前，可以用 `template.schema.moduleId` 作为模板归属模块的真相（编辑器保存时会把 `moduleId` 写进 schema）。但这只是过渡：schema 里的字段可以被编辑，也不方便列表筛选。

## 四、资源行为

### 4.1 同模块实例化（主路径）

模板归属模块 A，新页面也建到 A：

- 数据源 / 变量 / 字典保持 `reference`，运行时按来源模块 A 解析，跟模块更新联动；
- `styleSetIds === undefined` 跟随 A 的样式集；显式 id 保持不变；
- 页面自建接口使用 A 的 env / L1。

行为与直接复制原页面一致，不需要任何资源转换。

### 4.2 跨模块实例化

模板归属 A，新页面建到 B。建页面弹窗需要让用户选择目标模块，并选择资源策略。

**策略 1：锁定来源（默认，改动最小）**

- 引用项继续读 A（现有 per-item `source.moduleId` 机制直接支持）；
- 样式集：`undefined` 跟随 B，显式 id 保留（样式集是全局资产，id 不随模块失效）；
- 页面自建接口使用 B 的 env / L1；
- 页面详情 / 编辑器里标注「数据源 / 字典 / 变量来自模块 A」；
- 生产注意：匿名发布快照必须按引用来源聚合，否则 A 的资源在线上回不来。

**策略 2：重绑到目标模块**

- 只重绑「来源 = 模板归属模块 A」的项；来自第三方模块 C 的引用保持不动；
- 匹配键：
  - 字典：`dictType`
  - 变量：`name`（模块变量的 `code`）
  - 数据源：优先 `code`（后端补齐后），否则按 `name` 预匹配 + 人工确认
- 匹配不到的项不静默删除：保留原引用并标记，或让用户选择「固化为快照」（字典 `items` / 变量值 / 接口定义都可以快照）。

### 4.3 资源策略对比

| 策略 | 模块联动 | 匿名发布 | 跨模块语义 | 复杂度 |
| --- | --- | --- | --- | --- |
| 锁定来源 | 保留（来源模块） | 依赖后端聚合所有来源模块 | 页面属 B，资源属 A | 低 |
| 重绑到目标模块 | 保留（目标模块） | 与普通页面一致 | 全部跟 B | 中，需要人工确认 |
| 固化为快照 | 失去 | 自包含 | 与模块无关 | 低，但数据会陈旧 |

推荐：默认「锁定来源」；同一模板需要长期在多个模块复用时，再提供「重绑 / 固化」选项。

## 五、预览与编辑

### 5.1 预览

需要加载「模板归属模块 + 所有引用项的 `source.moduleId`」的上下文（env / L1 / 样式集）后再渲染。

现状限制：

- `RendererRoot` 只接受一个 `module` prop（`packages/renderer/src/RendererRoot.tsx`）；
- `loadPageRuntime` 只按 `page.moduleId` 拉模块（`packages/renderer/src/runtime/pageRuntime.ts`）。

两种改法：

1. 给 `RendererRoot` 增加 `modules` 列表 / 或在挂载前把各模块 `pageStore.setModuleContext` 预先写入；
2. 给 `loadPageRuntime` 增加「按引用来源收集模块」的能力，模板预览复用它。

### 5.2 编辑

编辑器需要增加模板模式：

- 路由：`/editor?templateId=xxx`；
- bootstrap：读 `GET /templates/detail`，`pageStore.moduleId = template.moduleId`；
- 保存：走 `/templates/update`（需要 schema + name），不能走 `/pages/update`；
- 保存时必须防止模板 schema 的 `moduleId` 被运行时副作用的归属模块覆盖（见 2.3）。

### 5.3 历史无模块模板

- 预览按 schema 快照渲染，并显式提示「未归属模块」；
- 实例化时强制选择模块；
- 模块被删除 / 停用时同样降级为快照渲染并提示。

## 六、发布快照

模板本身不发布，但实例化出的页面会发布。关键约束：

- 页面有归属模块时，`/pages/published` 的聚合行为与普通页面一致；
- 使用「锁定来源」且存在跨模块引用时，匿名快照必须覆盖所有引用来源模块；
- 后端若不改聚合逻辑，跨模块实例化应默认走「重绑 / 固化」，否则线上会缺字典项 / 变量值 / 数据源定义。

## 七、需要后端配合

1. 模板契约增加 `moduleId`（`TemplateVO` / 创建 / 更新 / 建页面 DTO），模板列表支持按模块过滤；
2. `/pages/published` 明确聚合范围：只聚合页面归属模块，还是覆盖页面所有引用来源模块；
3. 数据源增加稳定的 `code`，跨模块重绑才有可靠匹配键；
4. `TemplateCreatePageDTO` 的 `name` 必填语义保留，前端弹窗补齐名称。

## 八、前端落地清单

**模板侧**

- `TemplateItem` 补 `moduleId` / `moduleName`；模板列表增加「所属模块」列与筛选；
- 模板详情：展示归属模块、资源依赖（数据源 / 变量 / 字典 / 样式集数量与来源模块）；
- 模板预览：加载模板模块 + 引用来源模块上下文后渲染；
- 模板编辑：编辑器模板模式，保存走 `/templates/update`。

**建页面侧**

- 「用模板建页面」弹窗：新页面名称（必填）、目标模块（默认模板模块）、资源策略（默认锁定来源）；
- 创建完成后按需调用 `/pages/module` 补归属（后端 DTO 未支持 `moduleId` 前的过渡方案）；
- 跨模块且选择重绑时，展示匹配结果与未匹配项，交给用户处理。

**运行时**

- 修复 `setModuleContext` 的归属回填副作用；
- 模板预览支持多模块上下文；
- 无模块页面的降级提示与体检项（引用项来源模块缺失 / 样式集跟随模块但无模块）。

## 九、待确认的产品问题

1. 是否允许模板跨模块使用？如果允许，默认策略是「锁定来源」还是「重绑」？
2. 模板是否需要「固化资源」开关（保存模板时就把字典 / 变量 / 数据源转快照）？适合一次性交付，不适合长期联动。
3. 模板列表是否要展示「引用外部模块资源」的警告标记？
4. 模板编辑是否开放完整页面编辑，还是只允许改名称 / 描述 / 预览图？
5. 模块删除时，归属该模块的模板如何处理：阻止删除、级联失效，还是转为无模块模板？

## 十、验证建议

- 单模块模板：存模板 → 建页面（同模块）→ 字典项、样式集、变量、数据源与源页面一致；
- 跨模块模板（锁定来源）：建到 B → 资源仍读 A，样式集跟随 B，匿名发布后资源不缺失；
- 跨模块模板（重绑）：未匹配项有明确提示，重绑后的引用项跟随 B；
- 历史无模块模板：预览 / 建页面均有显式降级提示；
- 编辑器保存模板不会把 `pageStore.moduleId` 的运行时回填写进 schema。
