# 编辑器启动接口聚合（`GET /pages/bootstrap`）

> 面向：后端 / 网关开发同学
> **状态：后端已实现，前端已切换。** 2026-10-26 实测真实网关（只读）：
> `page` / `module` / `styleSets` / `componentConfigs` / `settings` 五个字段与各自的单接口
> **逐字段 JSON 完全一致**（`styleSets` 顺序 = `module.styleSetIds`，停用项未过滤）。
> 编辑器带 `pageId` 进入时启动请求由 5 条降为 **1 条**，见 §7。
>
> 本文保留为接口契约与验收记录：§4 的语义约束仍然有效，§8 的后端缺口仍未处理。

## 1. 背景与目标

编辑器进入 `/editor?pageId=xxx` 时，前端需要拉齐页面、模块、组件配置、样式集、系统设置才能完整渲染画布与左右面板。目前这些数据分散在多个单实体接口上，前端只能串行/并行地拼。

目标：提供 **1 个聚合读接口**，一次返回编辑器首屏所需的全部数据，把启动请求从 5 条降到 1 条。

## 2. 现在还剩哪些请求

前端已经做完的收敛（本轮已完成，后端无需配合）：

| 原来 | 现在 |
| --- | --- |
| 每个样式集一次 `POST /styleSets/detail`（N 条串行） | 1 条 `POST /styleSets/list` |
| `GET /modules/detail` 打两遍（页面上下文 + 样式集） | 1 条 |
| 组合/业务组件页签各拉一次 `POST /components/list` | 懒加载，不点开不请求；首次点开 1 条 |
| 组件配置 / 系统设置重挂载重拉 | 进程内缓存 |

编辑器启动时原本会发、现在由 `GET /pages/bootstrap` 一次带回的 5 条：

| 请求 | 用途 | 是否阻塞首屏 |
| --- | --- | --- |
| `GET /pages/detail?id=` | 页面工作副本（schema） | 是 |
| `GET /modules/detail?id=` | 页面归属模块：`envs`（地址映射）、`interceptors`（L1）、`name`、`styleSetIds` | 是（必须在 `setPageData` 之前） |
| `POST /styleSets/list` | 样式集目录（主题 token） | 否（只影响主题） |
| `POST /component-configs/list` | 组件配置（分组 / 禁用 / 子组件限制） | 否 |
| `GET /system` | 站点名称 / 主题 / 语言 | 否 |

**不建议**塞进聚合接口的：

- `POST /components/list`（已发布组合/业务组件）：依赖用户操作，前端已懒加载，进页面时并不需要。
- `/dicts/list`、`/variables/list`、`/dataSources/list`：只在页面含「引用模式」的字典/变量/数据源时才请求，依赖页面内容，且是服务端分页语义，见 §7 P2。

## 3. 接口契约（已实现）

```http
GET /pages/bootstrap?id={pageId}
```

- 只读接口，沿用 `GET /pages/detail?id=` 的风格。
- 如果网关约定详情/读写统一走 `POST` + `IdDTO`，也可改成 `POST /pages/bootstrap`，body `{ "id": 1 }`；前端两行适配。

响应仍走统一信封 `ApiResponse<T>`：`{ code, data, message }`，业务失败 `code != 0`。

### 响应体

> 已按此形状落实现（`PageBootstrapVO`）。`page` 在真实网关上的键与 `GET /pages/detail`
> 完全相同：`variables / apis / elements / pageId / moduleId / pageName / config / elementsMap /
> version / events / dicts`。

```ts
interface PageBootstrapVO {
  page: PageSchema;                  // 同 GET /pages/detail 的返回值
  module: ModuleVO | null;           // 同 GET /modules/detail 的返回值
  styleSets: PgStyleSet[];           // 页面归属模块关联的样式集，按 module.styleSetIds 顺序
  componentConfigs: PgComponentConfig[];  // 同 POST /component-configs/list
  settings: SysSettings | null;      // 同 GET /system
}
```

字段语义：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `page` | 是 | 与 `GET /pages/detail` **完全一致**（含 `pageId`、`pageName`、`moduleId`、`schema` 等）。`schema` 是后端不透明 JSON，原样返回，不要在聚合接口里解析或裁剪。 |
| `module` | 是（可为 `null`） | 页面归属模块详情。`page.moduleId` 为空（未关联模块）、模块已删除时返回 `null`，前端按「无模块」处理。必须包含 `envs`、`interceptors`、`styleSetIds`、`name`。 |
| `styleSets` | 是（可为空数组） | 只返回 `module.styleSetIds` 里存在的样式集，**顺序与 `module.styleSetIds` 一致**；不存在的 id 跳过；`status` 停用的也要返回（前端叠加 token 时会自己跳过停用项）。`module` 为 `null` 时返回 `[]`。 |
| `componentConfigs` | 是（可为空数组） | 全量组件配置，字段与 `POST /component-configs/list` 一致，不做筛选。 |
| `settings` | 是（可为 `null`） | 与 `GET /system` 一致。取不到时返回 `null`，前端保留默认值。 |

示例：

```json
{
  "code": 0,
  "data": {
    "page": {
      "pageId": "1001",
      "pageName": "设备总览",
      "moduleId": "12",
      "schema": { "elements": [], "elementsMap": {}, "config": {} }
    },
    "module": {
      "id": "12",
      "code": "device",
      "name": "设备模块",
      "status": 1,
      "envs": { "prod": { "baseURL": "https://api.example.com" } },
      "interceptors": {},
      "styleSetIds": [3, 5],
      "defaultDictScopes": {}
    },
    "styleSets": [
      { "id": 3, "code": "energy-blue", "name": "能源蓝", "status": 1, "tokens": {} },
      { "id": 5, "code": "compact", "name": "紧凑密度", "status": 1, "tokens": {} }
    ],
    "componentConfigs": [
      { "id": 1, "type": "Card", "source": "system", "name": "卡片", "sort": 10, "disabled": 0, "childTypes": null }
    ],
    "settings": { "siteName": "示例站点", "theme": "light", "language": "zh-CN" }
  },
  "message": "ok"
}
```

## 4. 前端依赖的关键语义（不能变）

1. **`module` 必须是页面归属模块**（对应 `page.moduleId`），不能是当前登录用户的默认模块或其它模块。
2. **`styleSetIds` 的顺序就是叠加顺序**：越靠后优先级越高。不要排序、去重或按 id 升序返回。
3. **部分失败策略**（与前端现在的容错一致）：
   - `page` 取不到 → 整个接口业务失败（`code != 0` / `data = null`），前端会回落到演示页；
   - `module` 取不到（含模块被删）→ `module = null`，`page` 照常返回；
   - `styleSets` / `componentConfigs` / `settings` 取不到 → 返回 `[]` / `[]` / `null`，**不要因此让整个接口失败**。主题、组件配置、站点名都不该阻塞页面打开。
4. **权限**：聚合接口对各子资源做与单接口一致的校验。编辑器用户需要页面、模块、样式集、组件配置、系统设置的读权限（`/styleSets/list` 现在编辑器已经在用，若之前只对 admin 开放需要一并放开）。
5. **id 类型**：前端同时接受数字与字符串（`ModuleVO.id` 规格是 string，`PgStyleSet.id` 是 int64）。如果 Long 序列化成字符串，前端已按字符串归一，不影响。

## 5. 实现方式（供核对，已完成）

- 新增 `PageBootstrapVO` + 一个 controller 方法（`page` 域下），service 里复现有查询：
  - `pageService.detail(pageId)` → `page`
  - `moduleService.detail(page.moduleId)` → `module`
  - `styleSetService.listByIds(module.styleSetIds)`（SQL `in` 一次取回，再按 `styleSetIds` 顺序重排）→ `styleSets`
  - `componentConfigService.listAll()` → `componentConfigs`
  - `systemService.get()` → `settings`
- 不要逐个 `styleSetService.detail(id)`，那会把 N+1 原封不动搬进后端。
- 无数据库表结构变更；纯新增读接口，不影响现有调用方（admin / renderer 继续用各自接口）。
- 可选：对 `page + module + styleSets` 加短 TTL 缓存或 `ETag` / `If-None-Match`，编辑器重复进入时可 304。不是必须。

## 6. 分阶段落地（当前进度）

| 阶段 | 接口 | 收益 | 状态 |
| --- | --- | --- | --- |
| **P0** | `GET /pages/context?id=` → `{ page, module, styleSets }` | 消掉启动时唯一的两段串行链和样式集 N+1；启动 5 → 3 条 | 未单独上线，已被 P1 覆盖 |
| **P1** | `GET /pages/bootstrap?id=`，含 `componentConfigs`、`settings` | 启动 5 → **1** 条 | **已实现，前端已切换（2026-10-26）** |
| **P2（可选）** | 聚合 reference 解析：页面里 `source.mode=reference` 的字典/变量/数据源 | 目前是每个来源模块各 3 条请求。需要先设计分页语义（不能把多个模块合并进一次分页查询，会截断结果），建议单独评估 | 未做 |

## 7. 前端切换结果

单一入口在 `apps/editor/src/composables/editorBootstrap.ts`，`loadEditorBootstrap()` 现在：

- 有 `pageId` → **只发一条** `GET /pages/bootstrap?id=`（`getPageBootstrapApi`，
  `apps/editor/src/api/modules/page.ts`）；失败才回落 `/demo`，与改造前「页面加载失败用演示数据」一致；
- 无 `pageId` → 仍走 `/demo`，组件配置 / 系统设置 / 模块上下文 / 样式集目录由各自请求预热。

`applyEditorBootstrap()` 写 store 的顺序不变，且聚合数据在 `setPageData` **之前**播种：

1. `primeStyleSetCatalog(styleSets)` —— 预先填好目录并把在途 Promise 置为已解析，
   `setPageData` 翻转 `moduleId` 触发的 watcher 不会二次请求 `/styleSets/list`；
   **例外**：模块声明了 `styleSetIds` 却带回空 `styleSets`（后端降级）、或页面有 `moduleId`
   却没带回 `module` 时不播种，留给 watcher 现取，避免把一次降级固化成整个会话没有主题；
2. `useComponentStore().setConfigs(componentConfigs)` —— 归一 id / disabled / childTypes 并置 `loaded = true`；
3. `primeSettings(settings)` —— 非 `null` 才写缓存；后端降级为 `null` 时页面信息面板下次调用仍会真实请求；
4. `setModuleContext(...)` → `setPageData(...)`（模块上下文先于首屏 autoLoad 数据源请求）。

归一全部在 API 边界完成：`page` 走既有 `toPageSchema`（补 `config` 默认值），
`styleSets` 复用 `toStyleSetItem`（id → string），`settings` 复用 `toSystemSettings`，
`componentConfigs` 由 store 的 `setConfigs` 统一归一。

## 8. 顺带的后端缺口（与聚合接口独立，建议一并排期）

1. **`POST /components/list` 不认 `status` / `includeContent`**
   编辑器左栏「组合组件 / 业务组件」传的是 `{ status: 'published', includeContent: 1 }`，但请求体实际只解析 `page/pageSize/keyword/moduleId`。后果：
   - 面板会列出**所有**组合组件，而不只是已发布的；
   - 拿不到 `content` 子树快照，拖进画布只有空壳。

   需要：支持 `status` 过滤与 `includeContent` 返回内容；同时请给出 `PgComponent.status`（integer）与 `draft / published / offline / deprecated` 的对应表 —— 规格里没有，前端不敢猜。

2. **`/dicts/list` 没有 `dictType` 过滤**
   前端为了拿一个字典，只能按模块拉全量再本地匹配。若后续支持 `dictType`（或 `code`）入参，字典引用解析可以更省。

3. **`/styleSets/list` 返回裸数组、无请求体**
   前端已按「全量目录」使用；如果后续样式集数量会变大，再考虑加分页 / 关键字参数（届时前端相应改为服务端筛选）。

## 9. 验收标准

- 进入编辑器（带 `pageId`）后，DevTools 里 `/api/` 只剩 1 条 `pages/bootstrap`（组件配置与系统设置不再单发）。
- 页面未关联模块：`module = null`、`styleSets = []`，编辑器正常打开。
- 模块关联 3 个样式集：返回顺序与 `module.styleSetIds` 完全一致；删除其中一个样式集后，该 id 被跳过、其余顺序不变。
- `module.envs` 与 `module.interceptors` 存在时，首屏自动加载的数据源请求带上对应地址映射与请求头（前端在 `setPageData` 前写入 store）。
- 任一非页面子资源失败（如 `/system` 异常）时，接口仍返回 `code = 0` 与完整 `page`，对应字段为 `null` / `[]`。

### 2026-10-26 实测记录（真实网关，只读，`pageSize=1`）

| 项 | 结果 |
| --- | --- |
| `page` vs `GET /pages/detail` | 键集合相同，`config / elements / elementsMap / apis / variables / dicts / events` JSON 逐项相同 |
| `module` vs `GET /modules/detail` | 键集合相同；`id / name / status / envs / interceptors / styleSetIds / defaultDictScopes / description` 逐项相同 |
| `styleSets` | 与 `/styleSets/list` 里按 `module.styleSetIds` 顺序取出的子集**完全一致**（本环境 2/3 条，id 为字符串） |
| `settings` vs `GET /system` | 完全一致 |
| `componentConfigs` vs `/component-configs/list` | 一致（本环境 0 条） |
| `id` 缺失 | `code = 1100`（业务失败） |
| `id` 非数字 | `code = 1001`（业务失败） |
| 未登录 | `code = 1002`（业务失败） |
