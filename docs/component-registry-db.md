# 组件仓库入库设计（系统组件注册表 + 嵌套规则）

> 面向：后端 / 前端
> 状态：**设计稿，待实现。** 本文只描述目标契约，**尚未向任何环境写入数据**。
> 关联：`docs/editor-bootstrap-backend.md`（`GET /pages/bootstrap` 已上线，其中 `componentConfigs`
> 就是本文这张表的全量读出）。

## 1. 目标与非目标

**目标**：把编辑器左栏「基础组件」页签里那 54 个系统组件（8 个分组）连同**嵌套规则**搬进数据库，
让「面板上有哪些组件、怎么分组排序、能不能拖、能拖进谁」由数据决定，而不是写死在
`apps/editor/src/config/components.ts`。

**非目标（本期不做）**：

- 组件的默认 `props / style`（仍由代码里的 `{Type}Config` 提供）——`defaultConfig` 字段继续留空。
- 组件的实现本体（`.tsx` 渲染组件）——永远在代码里。
- 组合组件 / 业务组件（那是 `/api/components`，另一条线，见 §3）。
- 按插槽分别限制（`slotChildTypes`，见 §6.3，预留但不实现）。

## 2. 现状

### 2.1 接口与表

| 接口 | 实体 | 现状能力 |
| --- | --- | --- |
| `POST /api/component-configs/list` | `PgComponentConfig` | 只读；**没有请求体**，返回裸数组（不是 `{list,total}`），不分页 |
| `POST /api/component-configs/update` | `PgComponentConfig` | 写；body 是**整个实体**（快照里没有 `*UpdateDTO`），按 `id` 更新 |
| — | — | **没有** create / batch / delete / seed |

`PgComponentConfig` 现有字段：`id / createdAt / updatedAt / type / source / name / groupName /
sort / disabled / childTypes / defaultConfig / deleted`。
规格里 `disabled` 是 `integer`（0/1），`id` 是 `int64`，`childTypes` 是 `string[]`。

### 2.2 线上实测（2026-10-26，只读，`pageSize=1`）

| 项 | 结果 |
| --- | --- |
| `POST /component-configs/list` | **0 条**（该环境从未播种过） |
| `POST /components/list` | 1 条（`code=search_common`，组合组件，`visibility=private`，`contentRef` 非空） |
| `POST /modules/list` | 本环境 0 条 |
| `GET /pages/bootstrap` | `componentConfigs` 与 `/component-configs/list` 一致（同为 `[]`） |

### 2.3 前端读取链（已就绪，不用改）

```text
GET /pages/bootstrap ──┐
                       ├─→ useComponentStore().setConfigs() ─→ configMap[type]
POST /component-configs/list ─┘
```

- 归一在 store 里做：`id → string`、`disabled: 1|'1'|true → true`、`childTypes → string[] | null`
  （见 `packages/store/src/modules/component.ts` 的 `normalizeConfig`）。
- 有 pageId 时不额外请求：`/pages/bootstrap` 已带回 `componentConfigs`
  （`apps/editor/src/composables/editorBootstrap.ts`）。

### 2.4 编辑器里真正消费这几条规则的地方

| 前端位置 | 消费的字段 | 行为 |
| --- | --- | --- |
| `apps/editor/src/components/EditorFreeRender/index.tsx`（`DropElement` / `RootDropZone`） | `childTypes` | `canDrop` → `componentStore.isChildAllowed(parentType, childType)`；**对所有插槽统一生效** |
| `apps/editor/src/views/editor/components/LeftPanel/components/ElementStore/DragElementItem.tsx` | `childTypes` | 选中父组件后，左栏里不允许拖入的组件置灰 + tooltip |
| 同上 | `disabled` | **没用 store**，用的是代码 `components.ts` 里的 `disabled` |
| `apps/editor/src/views/editor/components/LeftPanel/components/ElementStore/BaseElement.tsx` | 分组 / 标题 / 图标 / 排序 | **全部来自代码** `components.ts` + `@free-code/icons` 的 `componentIconMap` |
| `apps/editor/src/utils/editor.ts` 的 `checkComponentType` | — | 想把表单组件限制在 Form/SearchForm 内，但它查的分组 key 是 `'form'`，实际分组 key 是 `'Form'`，**永远匹配不上 → 目前没有生效** |

结论：**嵌套规则**（`childTypes`）已经接通，「面板元数据」（分组 / 排序 / 图标 / 禁用）还没接。
所以这次入库不只是「存一份数据」，还需要配套补字段和前端改造（§8）。

## 3. 为什么落在 `/api/component-configs`，而不是 `/api/components`

用户最初的提法是存进 `/api/components`。核对规格后不建议这么做：

| 维度 | `/api/component-configs` | `/api/components` |
| --- | --- | --- |
| 语义 | 注册表：`type / name / groupName / sort / disabled / childTypes`，规格原文「系统组件注册表项，控制组件在编辑器中的可用性」 | 组件资产：`code / name / moduleId / status / visibility / version / author / contentRef` |
| 编辑器是否读 | 读（`/pages/bootstrap` 与 `/component-configs/list`） | 只读「组合组件」页签 |
| 嵌套规则 | 有独立可查询的 `childTypes` 列 | 只能塞进不透明的 `content`（大 JSON，存 MongoDB，列表只回 `contentRef`），查不了也校不了 |
| 被谁消费 | 画布拖放判定 | 组合组件面板 |

另外两条硬伤：

1. 组合组件页签调的是 `POST /components/list`，而后端**不认** `status` 过滤
   （见 `docs/editor-bootstrap-backend.md` §8.1）。系统组件一旦进这张表，就会出现在「组合组件」页签里。
2. `content` 在列表/详情里都不回传实体（只有 `contentRef`），前端拿到也读不出嵌套规则。

**如果后端坚持用 `/api/components`**，至少需要：一个系统/组合的判别字段（如 `kind: system|composite`）、
`/components/list` 支持按 `kind` 过滤、`content` 可回读。收益仍然不如 `component-configs`。

## 4. 数据模型

### 4.1 现有字段（保留）

| 字段 | 类型 | 语义 |
| --- | --- | --- |
| `type` | string | 组件类型标识，如 `Div`、`SearchForm`，与渲染注册表 key 一致。**全局唯一** |
| `source` | string | `system`（代码实现）/ `custom`（远程自定义）。本期全部 `system` |
| `name` | string | 面板显示名，如「业务表格」 |
| `groupName` | string | 分组显示名，如「容器组件」 |
| `sort` | int | 组内排序 |
| `disabled` | int | `1` = 不出现在组件仓库（可用于「只有入口、没有实现」的占位组件） |
| `childTypes` | string[] \| null | 允许拖入的类型白名单；`null` / `[]` 现有语义 = **不限制** |
| `defaultConfig` | object | 预留，本期不写 |

### 4.2 需要新增的字段

| 字段 | 类型 | 默认 | 为什么需要 |
| --- | --- | --- | --- |
| `nestable` | int (0/1) | `1` | **「叶子组件不接受任何子组件」现在表达不出来**：`null` 和 `[]` 都是不限制。当前画布给每个元素都渲染了拖放区，没有这个标志位，41 个叶子组件下面都会挂一个可拖入的空盒子 |
| `groupKey` | string | `''` | 前端要按稳定的 key 分组（`Scene / Functional / BasicComp / Layouts / Form / Charts / LayoutComp / MicroApp`）。`groupName` 是显示名，会被改文案 |
| `groupSort` | int | `0` | 分组之间的顺序。只有组内的 `sort` 无法复原 8 个组谁在前面 |
| `icon` | string \| null | `null` | Iconify 名（如 `lucide:table`）。**可选**：代码里已有一份覆盖全量的 `componentIconMap`，DB 为空时前端回落到按 `type` 查表。只有「不发布前端就要加新组件」时才需要 |

> 分组元数据也可以做成独立表（`component_group: id / key / name / sort` + 本表 `groupId`）。
> 8 个分组的量级下，上面三个字段更省事；如果以后分组要由运营维护，再拆表。

### 4.3 语义约束（请后端校验）

1. `type` 非空且在表内唯一（建议加唯一索引）；`update` 不允许改 `type`。
2. `source ∈ {system, custom}`；`disabled ∈ {0,1}`；`nestable ∈ {0,1}`。
3. `nestable = 0` 时 `childTypes` 必须为 `null`（或 `[]`），否则是自相矛盾的配置。
4. **`childTypes` 里的每个类型都必须能在同一张表里找到对应 `type`**。拼错一个字母的后果是「拖进去永远失败」，
   且前端没有任何提示 —— 必须服务端校验，批量导入时做成整批先校验后写入。
5. `childTypes` 只列**启用**的类型（`disabled=0`），外加结构型节点（`Tab`）。
6. 不需要做环检测（A 允许 B、B 允许 A 是合法的嵌套）。

## 5. 接口设计

### 5.1 需要新增

| 接口 | 用途 | 关键点 |
| --- | --- | --- |
| `POST /api/component-configs/seed` | **播种 / 初始化**（本设计的主要诉求） | body `{ rows: PgComponentConfig[], mode }`；`mode` 默认 `insert-missing`：按 `type` 跳过已存在的行，**不覆盖**运营在 admin 里改过的值。`overwrite` 才整行覆盖 |
| `POST /api/component-configs/create` | 单条新建（后续「自定义组件」用） | 校验 §4.3；返回落库后的整行 |
| `POST /api/component-configs/delete` | 删除 | body `{ ids: [] }` 或 `{ type }`；逻辑删除，置 `deleted`。用于清掉灌错的数据 / 回滚 |
| （可选）`POST /api/component-configs/upsert` | 按 `type` 单条 upsert | 与 `seed` 的 `overwrite` 模式等价；不做也行 |

`seed` 的响应建议带上明细，方便核对：

```json
{ "code": 0, "data": { "inserted": 55, "skipped": 0, "invalid": [] }, "message": "ok" }
```

### 5.2 复用，不用新增

- **读**：`/component-configs/list`（全量裸数组）与 `/pages/bootstrap` 的 `componentConfigs` 已经够用。
  55 行的量级不需要分页；如果以后行数上千再加 `page/pageSize`（届时前端相应改为服务端筛选）。
- **改**：`/component-configs/update` 已存在，admin 侧沿用。

### 5.3 幂等与回滚

- `seed` 以 `type` 为幂等键，重复执行不会产生重复行。
- 回滚：`delete` 按 `ids` 删除（`seed` 响应里可以回传 `insertedIds`），或按 `source='system'`
  清空后重新播种。
- 后续若种子内容迭代（新增字段/组件），**优先 `insert-missing`**：已存在的行保留运营改过的
  `disabled / childTypes`，新组件补进来。

### 5.4 权限

- 编辑器：只需 `/component-configs/list` 的读权限（`/pages/bootstrap` 已包含）。
- admin：新增的 `seed / create / delete` 需要管理端权限；`seed` 是一次性初始化操作，建议只对超管开放。

## 6. 嵌套规则

### 6.1 表达方式

```text
nestable = 0                    → 不接受任何子组件（所有插槽，含 header / footer）
nestable = 1 且 childTypes 为 null → 不限制
nestable = 1 且 childTypes 非空    → 只有白名单里的类型能拖入（仍是**对所有插槽统一**生效）
```

兼容旧数据（客户端按这个顺序兜底）：`nestable` 字段缺失时，`childTypes === null` 视为 `nestable = 1`，
`childTypes === []` 视为 `nestable = 0`。

### 6.2 判定顺序（客户端实现口径）

```ts
function isChildAllowed(parent: ComponentConfigItem, childType: string): boolean {
  if (parent.nestable === false) return false;          // 叶子
  if (!parent.childTypes || parent.childTypes.length === 0) return true; // 不限制
  return parent.childTypes.includes(childType);
}
```

### 6.3 插槽级限制（预留，本期不实现）

现在 `EditorFreeRender` 给每个元素同时支持 `default` 和具名插槽（`header / footer`），
所有插槽共用同一份 `childTypes`。如果以后要「头部只能放标题/文本」，再加：

```json
"slotChildTypes": { "header": ["Title", "Text"], "footer": [] }
```

合并规则（届时要写死，避免歧义）：**插槽有条目就用插槽的（`[]` = 该插槽不允许任何组件），没有条目就回落到 `childTypes`**。
`null` 不用在这里表达「不限制」——省略这个 key 就是回落。

## 7. 种子数据

### 7.1 分组（8 个，`groupSort` 即顺序）

| groupSort | groupKey | groupName | 组件数 |
| --- | --- | --- | --- |
| 1 | `Scene` | 场景组件 | 7 |
| 2 | `Functional` | 功能组件 | 9（+1 结构型 `Tab`） |
| 3 | `BasicComp` | 基础组件 | 5 |
| 4 | `Layouts` | 容器组件 | 4 |
| 5 | `Form` | 表单组件 | 16 |
| 6 | `Charts` | 图表组件 | 8 |
| 7 | `LayoutComp` | 布局组件 | 4 |
| 8 | `MicroApp` | 微服务 | 1 |
| — | — | **合计** | **54** |

> 命名陷阱：左栏第一个**页签**叫「基础组件」，而页签里还有一个**分组**也叫「基础组件」（`BasicComp`）。
> 别把页签名当成 `groupName`。

### 7.2 类型清单（`sort` = 组内顺序，与 `components.ts` 一致）

**Scene**：`SearchForm` 搜索表单、`TablePro` 业务表格、`ChartPro` 业务图表、`PageContainer` 单页容器、
`TabPanelPage` 标签页窗格、`CardPro` 业务卡片、`DataCard` 数据卡片。

**Functional**：`Tabs` 标签页、`Button` 按钮、`Modal` 弹框\*、`FileUpload` 文件上传\*、`List` List组件\*、
`Descriptions` 描述列表\*、`Empty` 空状态\*、`Steps` 步骤条\*、`Pagination` 分页。
（\* 为 `disabled=1`：渲染注册表 `packages/components/src/FreeRender/registry.ts` 里没有实现，只留了入口。）

**BasicComp**：`Image` 图片、`Title` 标题、`Text` 文本、`Link` 超链接、`Tag` 标签。

**Layouts**：`Form` Form容器、`Flex` Flex容器、`Grid` Grid容器、`Div` Div容器。

**Form**（16 个）：`Input`、`InputNumber`、`Select`、`DatePicker`、`DatePickerRange`、`Radio`、`CheckBox`、
`Switch`、`TextArea`、`TimePicker`、`TimePickerRange`、`Segmented`、`Cascader`、`Slider`、`TreeSelect`、`Upload`。

**Charts**：`PieChart`、`LineChart`、`ColumnChart`、`BarChart`、`TinyLine`、`TinyColumn`、`Progress`、`RingProgress`。

**LayoutComp**：`Space` 间距、`Divider` 分割线、`Row` 行组件、`Col` 列组件。

**MicroApp**：`IFrame`\*。

**结构型补充（不在面板展示）**：`Tab`。它由 `Tabs` 属性面板的「添加」按钮创建
（`apps/editor/src/components/CustomRenderers/TabSetting.tsx`），左栏里没有它的入口。
它需要一行（`disabled=1`、`nestable=1`），否则 `Tabs.childTypes = ["Tab"]` 会引用到表里不存在的类型，
服务端校验（§4.3）会直接拒掉整批种子。

> 数量核对：54 + `Tab` = **55 行**；其中 `disabled=1` 的 8 行（7 个未实现 + `Tab`）；启用 47 行。

### 7.3 嵌套矩阵

**可嵌套（14 个）**：

| 组件 | childTypes |
| --- | --- |
| `Div` `Flex` `Grid` `CardPro` `PageContainer` `TabPanelPage` `TablePro` `Col` `Tab` | `FLEXIBLE`（30 项，见下） |
| `Form` `SearchForm` | 16 个表单组件 + `Button` + `Divider` |
| `Tabs` | `["Tab"]` |
| `Row` | `["Col"]` |
| `Space` | `Image` `Title` `Text` `Link` `Tag` `Button` `Divider` `Pagination` |

**`FLEXIBLE` = 30 项**（= 启用 47 − 16 表单组件 − `Col`）：

- Scene（7）：`SearchForm` `TablePro` `ChartPro` `PageContainer` `TabPanelPage` `CardPro` `DataCard`
- Functional（3）：`Tabs` `Button` `Pagination`
- BasicComp（5）：`Image` `Title` `Text` `Link` `Tag`
- Layouts（4）：`Form` `Flex` `Grid` `Div`
- Charts（8）：`PieChart` `LineChart` `ColumnChart` `BarChart` `TinyLine` `TinyColumn` `Progress` `RingProgress`
- LayoutComp（3）：`Space` `Divider` `Row`

**叶子（41 个，`nestable=0`、`childTypes=null`）**：
`ChartPro` `DataCard`（Scene）；`Button` `Pagination` 与 6 个未实现占位
（`Modal` `FileUpload` `List` `Descriptions` `Empty` `Steps`）；5 个基础组件
（`Image` `Title` `Text` `Link` `Tag`）；16 个表单组件；8 个图表；`Divider`；`IFrame`。

> 为什么 `Col` 不在 `FLEXIBLE` 里：`Col` 只应出现在 `Row` 内。为什么 16 个表单组件不在里面：
> 它们只应出现在 `Form` / `SearchForm` 内。这两条是目前代码里想表达、但没真正生效的规则
> （见 §2.4 的 `checkComponentType`）。

### 7.4 示例行

```json
{
  "type": "Div",
  "source": "system",
  "name": "Div容器",
  "groupKey": "Layouts",
  "groupName": "容器组件",
  "groupSort": 4,
  "sort": 4,
  "icon": null,
  "disabled": 0,
  "nestable": 1,
  "childTypes": [
    "SearchForm", "TablePro", "ChartPro", "PageContainer", "TabPanelPage", "CardPro", "DataCard",
    "Tabs", "Button", "Pagination",
    "Image", "Title", "Text", "Link", "Tag",
    "Form", "Flex", "Grid", "Div",
    "PieChart", "LineChart", "ColumnChart", "BarChart", "TinyLine", "TinyColumn", "Progress", "RingProgress",
    "Space", "Divider", "Row"
  ]
}
```

叶子行：

```json
{ "type": "Input", "source": "system", "name": "文本框", "groupKey": "Form", "groupName": "表单组件",
  "groupSort": 5, "sort": 1, "icon": null, "disabled": 0, "nestable": 0, "childTypes": null }
```

### 7.5 体积估算

55 行，`childTypes` 最多 30 项、约 20 字节/项 → 整份约 **30 KB**（gzip 后个位数 KB）。
`/pages/bootstrap` 全量返回没有压力；如果以后把 `defaultConfig` 也入库，再考虑让 bootstrap 只回元数据。

## 8. 前端后续改造（数据化之后才做，本轮不改）

| 文件 | 改动 |
| --- | --- |
| `packages/types/src/index.ts` | `ComponentConfigItem` 加 `nestable: boolean`、`groupKey?`、`groupSort?`、`icon?` |
| `packages/store/src/modules/component.ts` | `normalizeConfig` 归一 `nestable`（缺失时按 §6.1 兜底）；`isChildAllowed` 先判 `nestable`；新增 `isNestable(type)` |
| `apps/editor/src/views/editor/components/LeftPanel/components/ElementStore/BaseElement.tsx` | 分组/标题/排序改从 `componentStore.configs` 派生；**代码注册表只作为「有实现」的兜底**（DB 为空时左栏不能是空的） |
| `.../ElementStore/DragElementItem.tsx` | `disabled` 合并 `componentStore.isDisabled(type)`；拖入判定沿用 `isChildAllowed` |
| `apps/editor/src/components/EditorFreeRender/index.tsx` | `nestable === false` 的元素**不渲染**末尾拖放区；`canDrop` 先判 `nestable` |
| `apps/editor/src/utils/editor.ts` | 删掉 `checkComponentType`（死代码，规则由 `childTypes` 接管） |
| `apps/admin/src/api/modules/componentConfig.ts` | `PgComponentConfig` 加新字段；`UpdateDTO` 放开 |
| admin 组件配置页 | 表单加 `nestable` 开关、`childTypes` 多选、`groupKey / groupSort`（如果做的话） |

回退策略：DB 为空时左栏必须仍然可用（回落到 `components.ts`）；这一条要在改造时明确写进代码，
否则一旦清库，编辑器左栏就是空白。

## 9. 验收标准

1. `seed` 执行一次后 `/component-configs/list` 返回 **55 行**；再执行一次仍 55 行（幂等）。
2. 每行的 `groupKey / groupName / groupSort / sort / disabled` 与 §7.1、§7.2 一致。
3. `childTypes` 里出现的每个类型都能在本表里查到（服务端校验 + 前端可加一次性自检脚本）。
4. `Tabs` 只能拖入 `Tab`；`Row` 只能拖入 `Col`；16 个表单组件只能拖入 `Form` / `SearchForm`；
   41 个叶子组件在任何位置都不出现拖放区。
5. `/pages/bootstrap` 的 `componentConfigs` 与 `/component-configs/list` 逐字段一致（含新增字段）。
6. `disabled=1` 的 8 个类型不出现在左栏。
7. 清空表后编辑器左栏回落到代码注册表，仍可正常拖拽（回退路径）。

## 10. 未决问题

| # | 问题 | 建议 |
| --- | --- | --- |
| 1 | 分组元数据放组件行（`groupKey/groupSort`）还是独立分组表 | 先放行上（8 组，够用） |
| 2 | `icon` 要不要入库 | 先不入库，前端按 `type` 查 `componentIconMap` |
| 3 | 播种接口形态：`seed`（批量+mode）还是 `create` + 循环 | 用 `seed`，幂等且能一次核对 |
| 4 | 叶子语义：新增 `nestable` 还是把 `[]` 重新定义为「不允许」 | 新增 `nestable`，不改旧语义 |
| 5 | 插槽级限制要不要现在做 | 不做，`slotChildTypes` 只写在文档里 |
| 6 | `Form` / `SearchForm` 允许的子类型是否要包含布局容器（`Div`/`Row`+`Col`/`Space`） | 先只给 16 表单 + `Button` + `Divider`，需要时用 `update` 调整 |
| 7 | `Admin` 组件配置页是否要加 `seed` 按钮 | 不必，`seed` 只做一次性初始化，走接口/脚本 |
