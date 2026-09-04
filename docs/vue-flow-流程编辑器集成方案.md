# vue-flow 流程编辑器集成方案

## Context

当前编辑器的事件配置（EventConfig）和数据配置（ApiConfig）采用表单列表模式，用户只能逐条编辑动作和转换规则，无法直观看到事件→动作→API→数据的完整链路。为提升配置可视化和编辑效率，计划在 `packages/flow` 中集成 `@vue-flow/core`，构建可视化流程编辑器。

四个核心场景：事件动作链、数据管道、组件交互全景、页面数据流。交互方式为独立面板/弹窗。

---

## 一、总体架构

### 1.1 数据模型映射

| 场景 | 流程节点 | 连线 |
|------|----------|------|
| 事件动作链 | EventType → trigger; Action → action; 分支 → branch | 顺序执行 / success / fail |
| 数据管道 | ApiRef(sourceType) → source; Transform → transform; 组件 → target | 数据流入 |
| 组件交互全景 | 选中组件为中心，左侧数据源，右侧事件输出 | 双向关联 |
| 页面数据流 | 全局 ApiDefinition → source; 组件引用 → consumer | 数据消费 |

### 1.2 包结构

```
packages/flow/
├── package.json
├── tsconfig.json
└── src/
    ├── index.ts                   # 统一导出
    ├── types.ts                   # FlowNode, FlowEdge, FlowMode 等类型
    ├── composables/
    │   ├── useFlowEditor.ts      # 核心流程状态 (nodes/edges/selection)
    │   ├── useEventFlow.ts       # EventType[] ↔ flow nodes/edges 转换
    │   ├── useDataFlow.ts        # ApiRef ↔ flow 转换
    │   ├── useComponentFlow.ts   # 组件交互全景
    │   └── usePageFlow.ts        # 页面数据流
    ├── nodes/
    │   ├── TriggerNode.tsx       # 事件触发器节点 (onClick, onLoad 等)
    │   ├── ActionNode.tsx        # 动作节点 (callApi/refresh/message/navigate/...)
    │   ├── DataSourceNode.tsx    # 数据源节点 (api/database/static)
    │   ├── TransformNode.tsx     # 转换节点 (mapping/filter/format/script)
    │   ├── ComponentNode.tsx     # 组件绑定节点
    │   └── BranchNode.tsx        # 分支节点 (success/fail)
    ├── edges/
    │   ├── SuccessEdge.tsx       # 绿色成功连线
    │   ├── FailEdge.tsx          # 红色失败连线
    │   └── DataEdge.tsx          # 蓝色数据流连线
    ├── panels/
    │   ├── FlowEditorDialog.tsx  # 全屏弹窗容器
    │   ├── FlowToolbar.tsx       # 工具栏 (缩放/适应/保存/撤销)
    │   └── NodePropertyPanel.tsx # 选中节点的属性编辑面板
    └── utils/
        ├── flowConverter.ts      # store 数据 ↔ flow 数据双向转换
        └── autoLayout.ts         # dagre 自动布局
```

### 1.3 依赖

```json
{
  "@vue-flow/core": "^1.48.2",
  "@vue-flow/background": "^1.3.2",
  "@vue-flow/controls": "^1.1.3",
  "@vue-flow/minimap": "^1.5.4"
}
```

---

## 二、核心类型定义

### 2.1 FlowNodeData（packages/flow/src/types.ts）

```typescript
export type FlowMode = 'event-chain' | 'data-pipeline' | 'component-panorama' | 'page-dataflow';

export interface FlowNodeData {
  label: string;
  nodeType: 'trigger' | 'action' | 'dataSource' | 'transform' | 'component' | 'branch';
  // 节点绑定的原始数据引用
  refType?: string;        // 'EventType' | 'Action' | 'ApiDefinition' | 'ApiRef' | 'Transform'
  refId?: string;          // 引用的 ID (eventId, actionIndex, apiId, etc.)
  actionType?: string;     // callApi / refresh / message / navigate / copy / custom
  sourceType?: string;     // api / database / static / expression
  icon?: string;
  status?: 'idle' | 'running' | 'success' | 'error';
  config?: Record<string, any>; // 节点的完整配置快照 (供属性面板编辑)
}

export interface FlowNode {
  id: string;
  type: string;            // 对应 nodes/ 下的组件名
  position: { x: number; y: number };
  data: FlowNodeData;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  type: string;            // 'success' | 'fail' | 'data' | 'default'
  label?: string;
  animated?: boolean;
}
```

### 2.2 与现有类型的关系

```
EventType {
  eventName, nickName, actions: Action[]
}
    ↓ useEventFlow.ts 转换
FlowNode(trigger) → FlowEdge → FlowNode(action[0]) → FlowEdge → FlowNode(action[1]) → ...

ApiRef {
  apiId, sourceField, transforms: ApiTransform[]
}
    ↓ useDataFlow.ts 转换
FlowNode(dataSource) → FlowEdge → FlowNode(transform[0]) → FlowEdge → ... → FlowNode(component)
```

---

## 三、四个场景详细设计

### 3.1 事件动作链编辑器

**触发入口**: EventConfig Tab → 每个 EventType 旁「可视化」按钮

**流程结构**:
```
[trigger: onClick] → [action[0]: callApi getDetail] → [action[1]: message 成功]
                                                        ↘ [branch: fail] → [action: message 失败]
```

**节点类型**:
- TriggerNode: 显示 eventName + nickName，图标为事件类型对应图标
- ActionNode: 显示 actionType + 节点标题（中文），颜色按类型区分
- BranchNode: 当 `continueOnError: true` 时插入，分出 success/fail 两条边

**编辑能力**:
- 拖拽调整节点顺序（连线自动重连）
- 从工具栏拖入新 ActionNode
- 选中节点 → 右侧 NodePropertyPanel 编辑该动作的 params
- 删除节点（连带清理连线）
- 保存时回写 `EventType.actions[]`

**Action 类型图标映射**:
- callApi: 📡 (蓝)
- refresh: 🔄 (绿)
- message: 💬 (橙)
- navigate: 🔀 (紫)
- copy: 📋 (灰)
- custom: ⚙️ (深灰)

### 3.2 数据管道编辑器

**触发入口**: ApiConfig Tab → 「可视化」按钮

**流程结构**:
```
[Source: API getTableData] → [Transform: fieldMapping] → [Transform: filter] → [Target: TablePro.columns]
```

**节点类型**:
- DataSourceNode: 显示 sourceType + sourceUrl/dataSourceId
- TransformNode: 显示 transformType + 简要配置
- ComponentNode: 显示组件 type + 绑定的 prop

**编辑能力**:
- 添加/删除 Transform 节点
- 编辑每个 Transform 的配置
- 保存时回写 `ApiRef.transforms[]`

### 3.3 组件交互全景

**触发入口**: RightPanel 新增「全景」Tab（或 ToolBar 上的按钮）

**流程结构**（以 TablePro 为中心）:
```
左侧: [API: getTableData] ──→ [TablePro] ──→ 事件行点击 ──→ [callApi: getDetail]
                              ↑                           └──→ [navigate: /detail]
右侧: [API: getDetail] ──→ [数据回填: Modal]
```

**特点**:
- 只读模式（不直接编辑，点击节点跳转到对应配置面板）
- 自动从 pageStore 收集该组件的所有 EventType、ApiRef、被其他组件引用的关系
- 帮助用户理解组件的完整交互链路

### 3.4 页面数据流

**触发入口**: LeftPanel 新增「数据流」Tab

**流程结构**:
```
全局数据源:
[API: getTableData] ──→ [TablePro]
[API: getOptions]   ──→ [Select]
[API: getDetail]    ──→ [Card.title, Card.description]
[DB: staticConfig]  ──→ [Title]

事件流:
[Button.click] ──→ [callApi: submitForm] ──→ [refresh: getTableData]
```

**特点**:
- 只读全局视图
- 帮助理解页面数据依赖关系
- 点击节点可选中画布中对应组件

---

## 四、编辑器集成方案

### 4.1 入口位置

```typescript
// apps/editor/src/views/editor/components/RightPanel/components/EventConfig/index.tsx
// 每个 EventType 卡片新增「可视化」按钮
<ElButton onClick={() => openFlowEditor('event-chain', eventType)}>
  <RenderIcon icon="GitBranch" /> 可视化
</ElButton>

// apps/editor/src/views/editor/components/RightPanel/components/ApiConfig/index.tsx
// 数据源配置区新增「可视化」按钮
<ElButton onClick={() => openFlowEditor('data-pipeline', apiRef)}>
  <RenderIcon icon="GitBranch" /> 可视化
</ElButton>
```

### 4.2 FlowEditorDialog 组件

```typescript
// packages/flow/src/panels/FlowEditorDialog.tsx
interface FlowEditorDialogProps {
  visible: boolean;
  mode: FlowMode;
  sourceData: EventType | ApiRef | ComponentType | null;
  onSave: (data: any) => void;
  onClose: () => void;
}
```

弹窗采用全屏 `ElDialog`（`fullscreen: true`），内部布局：

```
┌──────────────────────────────────────────────────────┐
│ [Toolbar] 缩放 | 适应 | 撤销 | 保存 | 关闭           │
├────────────────────────────────────┬─────────────────┤
│                                    │ 节点属性面板     │
│         vue-flow 画布              │ (选中节点时显示) │
│                                    │                 │
│                                    │                 │
├────────────────────────────────────┴─────────────────┤
│ [StatusBar] 节点数 | 连线数 | 缩放比例                 │
└──────────────────────────────────────────────────────┘
```

### 4.3 在 apps/editor 中的引入

```typescript
// apps/editor/src/views/editor/components/RightPanel/components/EventConfig/index.tsx
import { FlowEditorDialog } from '@free-code/flow';

// 状态
const flowVisible = ref(false);
const flowMode = ref<FlowMode>('event-chain');
const flowSource = ref<any>(null);

function openFlow(mode: FlowMode, source: any) {
  flowMode.value = mode;
  flowSource.value = source;
  flowVisible.value = true;
}

function handleFlowSave(data: any) {
  // 回写到 editorStore / pageStore
  if (flowMode.value === 'event-chain') {
    editorStore.editElementProps(selectedId, 'events', data);
  } else if (flowMode.value === 'data-pipeline') {
    editorStore.editElementProps(selectedId, 'apiRefs', data);
  }
  flowVisible.value = false;
}
```

---

## 五、实现步骤

### Phase 1: 基础设施 (packages/flow)

1. **创建 packages/flow 包骨架**
   - `package.json`（声明 @vue-flow/* 依赖）
   - `tsconfig.json`（继承内部 tsconfig）
   - `src/index.ts`（导出 FlowEditorDialog + types）

2. **定义核心类型** (`src/types.ts`)
   - FlowNodeData, FlowNode, FlowEdge, FlowMode

3. **实现自定义节点组件** (`src/nodes/`)
   - TriggerNode.tsx（蓝紫色，事件图标）
   - ActionNode.tsx（按 actionType 着色，显示标题）
   - DataSourceNode.tsx（青色，数据库图标）
   - TransformNode.tsx（橙色，转换图标）
   - ComponentNode.tsx（绿色，组件图标）
   - BranchNode.tsx（菱形，success/fail 分支）

4. **实现自定义连线** (`src/edges/`)
   - SuccessEdge.tsx（绿色带箭头）
   - FailEdge.tsx（红色带叉号）
   - DataEdge.tsx（蓝色带数据流动画）

### Phase 2: 流程编辑器核心

5. **实现 useFlowEditor composable** (`src/composables/useFlowEditor.ts`)
   - 管理 nodes/edges 响应式状态
   - 提供 addNode/removeNode/updateNode/addEdge/removeEdge 方法
   - 内置撤销/重做（快照栈，复用编辑器的思路）

6. **实现 flowConverter** (`src/utils/flowConverter.ts`)
   - `eventToFlow(event: EventType): { nodes, edges }` — EventType → flow 数据
   - `flowToEvent(nodes, edges): EventType` — flow 数据 → EventType
   - `apiRefToFlow(apiRef: ApiRef, apiDef: ApiDefinition): { nodes, edges }`
   - `flowToApiRef(nodes, edges): ApiRef`

7. **实现 autoLayout** (`src/utils/autoLayout.ts`)
   - 使用 dagre 算法自动排列节点
   - 支持水平/垂直两种方向
   - 保存时自动触发布局优化

### Phase 3: 面板组件

8. **实现 FlowEditorDialog** (`src/panels/FlowEditorDialog.tsx`)
   - 全屏 ElDialog + VueFlow 画布 + Background + Controls + MiniMap
   - 根据 mode 动态选择 useEventFlow / useDataFlow / useComponentFlow / usePageFlow
   - 顶部 ToolBar（缩放、适应画布、撤销、保存、关闭）
   - 右侧 NodePropertyPanel（选中节点时显示属性编辑表单）

9. **实现 NodePropertyPanel** (`src/panels/NodePropertyPanel.tsx`)
   - 根据 nodeType 渲染不同的属性表单
   - ActionNode → actionType 选择 + params JSON 编辑
   - DataSourceNode → sourceType + sourceUrl
   - TransformNode → transformType + fieldMapping
   - 实时同步到节点 data

### Phase 4: 场景实现

10. **实现 useEventFlow** (`src/composables/useEventFlow.ts`)
    - EventType → nodes/edges（trigger → action[0] → action[1] → ...）
    - 分支处理：当 continueOnError 时，插入 BranchNode，分出 success/fail 边
    - 支持拖拽添加新动作节点、删除节点

11. **实现 useDataFlow** (`src/composables/useDataFlow.ts`)
    - ApiRef → nodes/edges（dataSource → transform[0] → transform[1] → component）
    - 支持添加/删除 transform 节点

12. **实现 useComponentFlow** (`src/composables/useComponentFlow.ts`)
    - 从 pageStore 收集选中组件的所有关联
    - 构建以组件为中心的全景图

13. **实现 usePageFlow** (`src/composables/usePageFlow.ts`)
    - 从 pageStore 收集所有 ApiDefinition 和组件的 ApiRef
    - 构建全局数据流图

### Phase 5: 编辑器集成

14. **集成到 EventConfig** (`apps/editor/.../EventConfig/index.tsx`)
    - 每个 EventType 卡片添加「可视化」按钮
    - 打开 FlowEditorDialog，mode='event-chain'
    - 保存时回写 EventType.actions

15. **集成到 ApiConfig** (`apps/editor/.../ApiConfig/index.tsx`)
    - 添加「可视化」按钮
    - 打开 FlowEditorDialog，mode='data-pipeline'
    - 保存时回写 ApiRef.transforms

16. **集成组件全景**（在 ToolBar 或 RightPanel 添加入口）
    - mode='component-panorama'，只读模式
    - 点击节点跳转到对应配置面板

17. **集成页面数据流**（在 LeftPanel 添加「数据流」Tab）
    - mode='page-dataflow'，只读模式
    - 点击组件节点选中画布组件

### Phase 6: 样式与交互打磨

18. **节点样式统一**
    - 使用 @emotion/css + Element Plus 主题变量
    - 节点圆角、阴影、悬停高亮
    - 连线动画（虚线流动效果）

19. **拖拽体验优化**
    - 左侧工具面板可拖入新节点
    - 节点吸附对齐
    - 连线自动路由（避免交叉）

20. **保存与预览**
    - 保存前预览变更 diff
    - 实时预览模式切换（编辑/只读）

---

## 六、验证方案

### 6.1 单元验证
- `eventToFlow` 和 `flowToEvent` 互转一致性测试
- `apiRefToFlow` 和 `flowToApiRef` 互转一致性测试
- autoLayout 输出合理性验证

### 6.2 集成验证
1. 打开编辑器，选中一个 Button 组件
2. 右侧「事件」Tab → 添加 onClick 事件 → 添加 callApi 动作 → 点击「可视化」
3. 弹窗中应显示 trigger → callApi 的流程图
4. 在流程图中拖入一个 message 动作节点，连线到 callApi 之后
5. 保存 → 关闭弹窗 → 事件列表中应出现新增的 message 动作
6. 切换到「数据」Tab → 配置 ApiRef → 点击「可视化」→ 应显示数据管道流程图

### 6.3 四场景验证
- **事件动作链**: 创建多动作事件（含 continueOnError），可视化后应显示分支
- **数据管道**: 创建含多个 transform 的 ApiRef，可视化后应显示管道
- **组件交互全景**: 选中有事件+数据绑定的组件，全景图应显示完整关联
- **页面数据流**: 页面有多个 API 和组件引用，数据流图应显示全局关系

---

## 七、关键文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `packages/flow/package.json` | 新建 | 包配置 |
| `packages/flow/tsconfig.json` | 新建 | TS 配置 |
| `packages/flow/src/index.ts` | 新建 | 导出 |
| `packages/flow/src/types.ts` | 新建 | 核心类型 |
| `packages/flow/src/composables/useFlowEditor.ts` | 新建 | 流程状态管理 |
| `packages/flow/src/composables/useEventFlow.ts` | 新建 | 事件→flow 转换 |
| `packages/flow/src/composables/useDataFlow.ts` | 新建 | 数据→flow 转换 |
| `packages/flow/src/composables/useComponentFlow.ts` | 新建 | 组件全景 |
| `packages/flow/src/composables/usePageFlow.ts` | 新建 | 页面数据流 |
| `packages/flow/src/nodes/*.tsx` | 新建 | 6 个自定义节点 |
| `packages/flow/src/edges/*.tsx` | 新建 | 3 个自定义连线 |
| `packages/flow/src/panels/FlowEditorDialog.tsx` | 新建 | 弹窗容器 |
| `packages/flow/src/panels/NodePropertyPanel.tsx` | 新建 | 节点属性面板 |
| `packages/flow/src/panels/FlowToolbar.tsx` | 新建 | 工具栏 |
| `packages/flow/src/utils/flowConverter.ts` | 新建 | 数据转换 |
| `packages/flow/src/utils/autoLayout.ts` | 新建 | 自动布局 |
| `apps/editor/.../EventConfig/index.tsx` | 修改 | 添加可视化入口 |
| `apps/editor/.../ApiConfig/index.tsx` | 修改 | 添加可视化入口 |
| `apps/editor/vite.config.ts` | 修改 | optimizeDeps 添加 vue-flow |
| `pnpm-workspace.yaml` | 修改 | catalog 添加 vue-flow 版本 |
