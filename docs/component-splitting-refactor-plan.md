# 组件代码拆分与共享封装方案

## Context

组件文件普遍臃肿：编辑器 `ApiDialog.tsx` 1238 行、`ApiConfig/index.tsx` 543 行；管理端 `modules/detail.tsx` 1054 行、`DataSourceFormDialog.tsx` 632 行；共享包 `ContractEditor.tsx` 925 行、`interceptor/RuleFormDialog.tsx` 810 行、`flow/FlowEditorDialog.tsx` 683 行。臃肿的成因高度一致：

1. 一个文件里混了「样式常量 + 多个面板 JSX + 内联子组件 + 业务逻辑（加载/保存/推断/校验）」；
2. 同一类交互在多个文件里各写一遍（多选删除、模块导入弹窗、变量类型/值转换、Token 默认值、JSON 读写、字段取值）；
3. 真正通用的能力没有沉淀到共享包，只能复制。

目标：**纯重构、不改行为**，把文件拆到可维护粒度；把跨 app 重复且与样式无关的部分沉淀到 `packages/utils` / `packages/ui`。已确认的三条边界：

- 全量分阶段推进，每批独立可验收；
- 只提升**无样式依赖**的通用件（纯逻辑、已用 Emotion 的组件）；Tailwind 组件不迁移、只在 app 内拆分；
- 不改变 DOM 结构、交互、公开 props/emits、watch 时序与弹窗文案。

可复用的既有范式：`packages/ui/src/interceptor/`（特性文件夹：对话框 + 列表 + meta/helpers + index 桶）、`packages/ui/src/Form/`、`apps/editor/src/components/CustomRenderers/`（注册表 + 同级 widget 文件）、`apps/editor/src/composables/`、`apps/editor/src/views/editor/styles/editorUi.ts`（共享类名）、`apps/editor/src/components/SortableRow.tsx`、`apps/editor/src/components/DataItemRender/`、`packages/ui/src/Themes/tokenCatalog.ts`、`packages/ui/src/JsonViewer`、`packages/ui/src/Dialog`。

---

## 一、拆分规范（所有批次统一执行）

**触发条件**（满足其一即拆）：> 250 行；≥ 2 个内联 `defineComponent`；≥ 10 个局部样式常量；同时承担 3 个以上职责。

**目录形态**（`Foo.tsx` → `Foo/index.tsx`，原有 import 路径保持不变）：

```text
Feature/
├── index.tsx        # 唯一对外入口：壳组件 + 导出（保留原 default / 命名导出）
├── components/      # 子组件，按面板/行拆分
├── composables/     # 状态与副作用（仅 setup 中调用）
├── styles.ts        # 本特性复用的类名 / Emotion 常量
├── constants.ts     # 类型枚举、预设、列定义
├── utils.ts         # 纯函数
└── types.ts
```

**行数预算**：叶子组件 ≤ 150 行；容器 `index.tsx` ≤ 250 行且 `setup` ≤ 120 行；单个 composable ≤ 200 行、只做一件事。只按职责拆，不为凑行数把一段 JSX 切碎。

**依赖方向**：`index.tsx → components / composables`；`components → utils / styles / types`；`composables → utils / types`。子组件禁止 import 本特性的 `index.tsx`；composable 禁止 import 组件；不新增父级 barrel（只有特性目录自己的 `index.tsx` 作为桶）。

**提升判据**：≥ 2 个 app/package 使用 + 与样式/UI 库无关 → `packages/utils`；需要 Vue 运行时（ref/watch）且 ≥ 2 个 app 使用 → 暂不进 `packages/utils`（其 tsconfig 仅含 `src/**/*.ts`，且当前完全框架无关），放使用方 app 的 `composables/`，等第二个消费方出现再抽到 `packages/ui/src/composables/`；已有 Emotion 的通用组件才进 `packages/ui`。Tailwind 类名永远留在 app 的 `src` 内（`@source` 只扫 app 源码）。

**样式与导出**：共享包继续用 Emotion / 原生 style；app 继续用 Tailwind + `cn()`。所有已导出的命名函数（如 `apiArgsToRows`、`leafPathsOf`）在特性 `index` 中重新导出，调用点不动。

---

## 二、阶段 0：共享底座（互不依赖，先做）

| 新文件 | 内容 | 消费方 |
| --- | --- | --- |
| `packages/utils/src/json.ts` | `cloneJson`、`parseJsonLoose`（空→undefined、非法→原串）、`stringifyJson` | ApiDialog、DataSourceFormDialog、ContractEditor、InterceptorOnion、admin detail |
| `packages/utils/src/variable.ts` | `VARIABLE_TYPE_OPTIONS` / `VARIABLE_TYPE_LABEL` / `coerceVariableValue` / `initVariableValueText` | editor VariableDialog、ImportVariablesDialog；admin VariableFormDialog、variables/index |
| `packages/utils/src/apiForm.ts` | `API_METHODS`、默认结果映射、`isBodyMethod`、请求头行 ↔ Record、结果映射 ↔ 模型 | ApiDialog、DataSourceFormDialog |
| `packages/ui/src/Themes/tokenHelpers.ts` | 从 `apps/admin/src/views/stylesets/tokenDefaults.ts` 平移：`getModeInitialValue` / `isTokenOverridden` / `getTokenDefaultHint` | admin TokenEditor、StyleSetFormDialog（后续 editor Token 相关可复用） |
| `packages/ui/src/General/confirm.ts` | `confirmDelete`（沿用现有 `ElMessageBox` 选项与文案） | ContractEditor、FlowEditorDialog；editor `utils/confirm.ts` 改为 re-export，10+ 调用点不动 |
| `packages/components/src/Scene/shared/fieldAccess.ts` | `readField` / `readFieldText`（保持 CardPro/DataCard 各自语义） | CardPro、DataCard |
| `packages/components/src/Scene/shared/apiData.ts` | `extractListLoose`（ChartPro）/ `extractListStrict`（TablePro），**不统一行为** | ChartPro、TablePro |
| `apps/editor/src/composables/useMultiSelect.ts` | 扁平列表 `useMultiSelect(rows, keyOf)` + 作用域列表 `createMultiSelect(keyOf)`：checked / toggle / count / all / reset | ApiArgsEditor、TransformRuleDialog、PageVar、PageDicts、PageInterface、EventConfig（按事件作用域） |
| `apps/editor/src/composables/useModuleImport.ts` | 模块列表加载、资源加载器、checked / itemModes / selectableList；资源适配器由调用方传入 | 三个 Import 弹窗 |

同步更新桶：`packages/utils/src/index.ts`、`packages/ui/src/General/index.ts`、`packages/ui/src/Themes/index.ts`。本轮不需要改任何 `package.json#exports`（都走已有根桶 / 子路径）。不做 `cn` 合并（两处各 3 行，收益小于调用面改动）。

---

## 三、阶段 1：`packages/ui` 内部拆分

- **ContractEditor**（`packages/ui/src/ContractEditor/`）：`ContractEditor.tsx` 只留壳；新增 `types.ts`、`constants.ts`（`FIELD_TYPES/PARAM_INS/PARAM_TYPES/ORIGIN_META`）、`utils.ts`（`isObjectType/childListOf/bodyRootList/blankField/blankParam`）、`styles.ts`、`composables/useContractDraft.ts`（原 refs / commit / `lastEmit` 哨兵 / `watch immediate` 原样迁入）、`components/ContractFieldRow.tsx`、`ContractFieldList.tsx`、`ContractParamsTable.tsx`。
- **RuleFormDialog**（`packages/ui/src/interceptor/`）：`RuleFormDialog.tsx` 只留壳；新增 `ruleForm/{constants.ts,utils.ts,styles.ts,codeEditor.ts}`（保留 `defineAsyncComponent` 工厂在模块顶层）、`ruleForm/composables/useRuleDraft.ts`、`ruleForm/{WhenEditor,ValueSourceEditor,EnvValueEditor}.tsx`。
- **JsonViewer**：`utils.ts`（`sortJson/formatDates/resolveByPath/copyText`）、`styles.ts`、`composables/useJsonViewer.ts`、`components/JsonToolbar.tsx`。
- **RuleList / InterceptorOnion**：`ruleList/{styles.ts,RuleSection.tsx,RuleRow.tsx,useRuleGroups.ts}`；`InterceptorOnion/model.ts`（`summarize/isDeductible/deduceBefore` 等纯函数）、`styles.ts`、`components/{PhaseBlock,RuleChip}.tsx`；把 465 行的 `interceptor/ruleMeta.ts` 拆成 `ruleMeta/{ops,env,types,index}.ts`，`interceptor/index.ts` 导出名不变。
- **轻量项**：`ThemesPopover`（样式 / SwatchGrid / draft）、`IconPicker`（`useIconPicker` + IconGrid）、`Form/InputUnit`（`utils.ts`）、`Themes/ThemeProvider`（context + fallback）、`CodeEditor`（`styles.ts` + Toolbar）。`tokenCatalog.ts` 不动。

---

## 四、阶段 2：编辑器核心数据面板

- **ApiDialog** → `PageInterface/ApiDialog/`：`index.tsx`（Dialog + 导航 + 面板头 + 页脚）、`types.ts`、`constants.ts`、`styles.ts`、`composables/{useApiDraft,useApiInference,useApiMountTree}.ts`、`components/{NavList,PreviewCard,Footer}.tsx`、`components/panels/{Basic,Request,Response,Contract,Interceptor,Content}Panel.tsx`。六个面板的 `display:none` 常驻挂载行为必须保留。
- **ApiConfig** → 同目录：`index.tsx`、`JsonPanel.tsx`（抽出内联组件）、`styles.ts`、`constants.ts`、`composables/{useApiBinding,useTransforms}.ts`、`components/{BindingCard,FieldPathCard,TransformRuleList,PreviewSection}.tsx`。
- **TransformRuleDialog** → 同目录文件夹：`index.tsx`、`constants.ts`（类型/预设）、`styles.ts`、`utils.ts`、`composables/useRuleMapping.ts`（复用 `useMultiSelect`）、`components/{MappingList,PresetPicker}.tsx`。
- **ApiArgsEditor** → `components/ApiArgsEditor/`：`index.tsx` 重新导出 default + 4 个既有命名 helper；`helpers.ts`、`styles.ts`、`useArgRows.ts`、`components/ArgRow.tsx`。
- **VariableWriteEditor** → `components/VariableWriteEditor/`：`index.tsx` 重新导出 default + 5 个既有命名 helper；`helpers.ts`、`styles.ts`、`useVariableWrites.ts`、`components/WriteRow.tsx`。

---

## 五、阶段 3：编辑器壳与交互

- **ToolBar** → `Editor/components/ToolBar/{index.tsx,styles.ts,types.ts,useHistoryMenu.ts,components/{HistoryDropdown,WidthControl,ExportDialogs}.tsx}`；flow 弹窗继续 `defineAsyncComponent`。
- **EventConfig** → `RightPanel/components/EventConfig/{index.tsx,styles.ts,utils.ts,components/{EventCard,ActionRow}.tsx}`；`EventActionDialog` 再拆 `constants.ts`（动作类型字段表）、`components/ActionTypeFields.tsx`。多选按事件作用域使用 `createMultiSelect`，保留「按索引倒序删除」。
- **EditorFreeRender** → `components/EditorFreeRender/{index.tsx,components/{DropElement,RootDropZone}.tsx,styles.ts,types.ts}`；两个内联 `defineComponent` 原样迁移（名称与注册顺序不变）。
- **FieldNameSelect** → `CustomRenderers/FieldNameSelect/{index.tsx,model/tree.ts,model/expressions.ts,styles.ts,components/PickerPanel.tsx}`。
- **PageStyleSetConfig** → `components/PageStyleSetConfig/{index.tsx,styles.ts,constants.ts,components/{StyleSetRow,TokenDialog}.tsx}`。
- **EffectConfig** → `StyleConfig/EffectConfig/{index.tsx,styles.ts,utils.ts,components/{EffectCard,TokenOverrideRows}.tsx}`。
- **StyleConfig/Render** → `StyleConfig/Render/{index.tsx,styles.ts,constants.ts,components/CssEditor.tsx}`。
- **useCanvasViewport** → `composables/useCanvasViewport/{index.ts,geometry.ts,pointer.ts,observers.ts}`，import 路径不变。

---

## 六、阶段 4：编辑器左栏弹窗

- 三个导入弹窗（`ImportDictsDialog` / `ImportVariablesDialog` / `ImportDataSourceDialog`）改为薄适配器，共用 `apps/editor/src/components/moduleImport/{ModuleImportDialog.tsx,styles.ts,types.ts}` + 阶段 0 的 `useModuleImport`。
- `DictDialog` → 文件夹 + `components/ItemRowsEditor.tsx`；`VariableDialog` → 文件夹 + `utils.ts`（改用共享变量 helper）。
- `PageVar/index.tsx`、`PageDicts/index.tsx`、`PageInterface/index.tsx` 接入 `useMultiSelect`；`PageInterface/index.tsx` 额外抽出 `countInterceptorRules` 到 `utils.ts`。
- `PageTree/index.tsx`（208 行）仅当拆分后仍 > 250 行才动，否则保留。

---

## 七、阶段 5：管理端重文件

- **`views/modules/detail.tsx`** → `views/modules/detail/{index.tsx,styles.ts,types.ts,constants.ts,composables/{useModuleDetail,useModuleSaves}.ts,components/{ModuleHeader,SectionNav}.tsx,components/panels/{Basic,Env,Interceptors,Grid,StyleSets,DataSources,Variables,Components}Panel.tsx}`。**共 8 个分区**；`GridPanel` 是 4 个分区共用的 vxe 表格，分区专属插槽渲染留在各自面板；加载/保存顺序不变。
- **DataSourceFormDialog** → 文件夹：`index.tsx`、`styles.ts`、`types.ts`、`constants.ts`、`utils.ts`、`composables/useDataSourceForm.ts`、`components/{SourceTypeFields,EnvSection,HeaderRowsEditor,ResultMappingSection,ResponsePreview,InterceptorSection}.tsx`；复用阶段 0 的 `apiForm` / `json`。
- **`views/components/index.tsx`** → 壳 + `components/{SystemTab,CustomTab}.tsx` + `constants.ts` + `styles.ts`。
- **TokenEditor** → 文件夹 + `components/{TokenNav,TokenCard,TokenControl}.tsx` + `composables/useTokenFilter.ts`；`tokenDefaults.ts` 迁到 ui（阶段 0）。
- **`views/pages/index.tsx`** → `constants.ts`、`composables/usePageList.ts`、`components/{PageToolbar,PageTable}.tsx`。

## 八、阶段 6：管理端次要文件

`router/utils.ts` → `router/utils/{index,transform,auth,menu,history}.ts`（`@/router/utils` 不变）；`layout/hooks/useTag.ts` → `useTag/{index,state,actions}.ts`；`variables/index.tsx` 与 `VariableFormDialog.tsx` 使用共享变量 helper 并拆出 `components/TypeFields.tsx`；`StyleSetFormDialog`、`DictFormDialog`、`PageDetailDialog`、`dicts/index.tsx` 按「styles/constants/面板」规则拆分，仅在 > 250 行时执行。

---

## 九、阶段 7：`packages/flow`

- `panels/FlowEditorDialog.tsx` → `panels/FlowEditorDialog/{index.tsx,constants.ts,styles.ts,utils.ts,composables/useFlowDialog.ts,components/{DialogHeader,FlowCanvas,FlowLegend,EmptyState}.tsx}`；`nodeTypes` / `MODE_BUILDERS` / `MODE_META` / `EDGE_MARKERS` 原样迁入 constants。
- 抽出 `panels/shared/RelationList.tsx`，替换 `MappingPropertyPanel` 与 `OverviewPropertyPanel` 中重复的 `renderRelations`；两个面板各自拆 `styles.ts` / composable。
- `NodePropertyPanel` → `constants.ts` + `components/NodeField.tsx`；`FlowToolbar` 只拆样式与按钮原语。

## 十、阶段 8：`packages/components` / `packages/plugins`

- `Scene/CardPro/`、`Scene/DataCard/` 使用 `shared/fieldAccess`；`Scene/ChartPro/`、`Scene/TablePro/` 使用 `shared/apiData`；各自补 `styles.ts`，组件壳保留原 default 导出。
- `Scene/TabPanelPage/` 拆 index + 防抖 composable（如仍未超预算可只抽 composable）。
- `plugins/vxe-grid`：新增 `utils.ts`（列归一化、omit）与 `styles.ts`；`VxeGridWrap/`、`TableGrid/` 拆 state/render。**两套列语义（wrapper 的 hidden/dict 解析、TableGrid 的扁平化）保持现状，不合并行为。**

---

## 十一、明确不做

- admin 的 pure-admin 遗留件（`ReDialog`、`RePureTableBar`、`ReSegmented`、`plugins/elementPlus.ts`、`directives/ripple`）；
- 运行时/数据层（`packages/store/**`、`packages/components/src/FreeRender/**` 的逻辑、`packages/utils/src/expression.ts`、`packages/request/**`、各 app `api/**`）；
- 颜色真值（`tokenCatalog.ts`、`varConfig.ts`、`tailwind.css`、`editorUi.ts` 只允许新增导出，不重排）；
- `packages/types/src/index.ts`（类型文件，拆分无运行时收益）；
- `packages/flow/src/utils/buildPageOverview.ts`（831 行）、`packages/page-inspector/src/ui/styles.ts`（689 行）——非组件文件，留待后续单独评估；
- 不改任何公开 props/emits、不改文案、不顺手修 bug、不调整样式值。

---

## 十二、验证（每批结束执行）

1. `npx prettier --check "<本批改动文件>"`（ESLint 10 已坏，不跑 lint）。
2. 相关包 typecheck：`pnpm --filter @free-code/utils typecheck`、`@free-code/ui`、`@free-code/components`、`@free-code/plugins`、`@free-code/flow`、`editor`、`admin`。
3. 冒烟（dev 9538 / 9539 / 9540）：
   - editor：接口弹窗 6 个分区与 sourceType 切换、ApiConfig 绑定/字段路径/转换规则增删改排序/预览、事件配置增删改与可视化流、变量写入、工具栏历史/缩放/宽度/导出/流程/保存、三个导入弹窗、字典/变量弹窗、样式效果与样式表单、画布拖放缩放。
   - admin：模块详情 8 个分区与保存、数据源 4 种类型、组件页签、样式集 Token 编辑器、页面列表发布/下线/复制/删除/存模板、变量/字典弹窗。
   - renderer：demo 页面。
4. 生产包：`pnpm --filter editor build` / `pnpm --filter admin build` + `npx vite preview`；确认 `#app` 有内容，editor 首屏不出现 `echarts` / `TablePro` / `monaco` chunk。
5. 对比 `git diff --stat` 与拆分前后行数、公开导出清单（`grep "export"` 特性 index）。仓库无测试，手工冒烟是唯一回归门禁。

## 十三、风险与顺序

| 风险 | 规避 |
| --- | --- |
| 循环依赖 | 只允许单向依赖：index → components/composables → utils/types/styles；不新增父级 barrel |
| `package.json#exports` 回归 | 本轮只用已有根桶与子路径；若新增跨 app 深路径，必须补 exports 并在 admin（无 vite alias）验证 |
| 重依赖被拽回首屏 | `defineAsyncComponent` 工厂留在模块顶层；不静态 import flow 桶 / CodeEditor |
| 响应式语义变化 | ref/watch/computed 原样迁移，保留 `immediate` 与 `lastEmit` 等身份哨兵；composable 只在 setup 调用 |
| Tailwind 丢失 | 所有类名留在 app 的 `styles.ts` 内；共享包不接收类名字符串 |
| 过度共享 | 默认本地；证明 ≥ 2 个消费方才提升；Vue composable 不进 `packages/utils` |
| 工作区已有未提交改动 | 每批只动清单内文件，先看 `git diff` 基线；不提交（除非另行要求） |

**顺序**：阶段 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8。每批独立可验收、可回退；共享包改动与其消费方必须在同一批内完成验证。
