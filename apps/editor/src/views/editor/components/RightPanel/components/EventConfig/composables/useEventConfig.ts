import { computed, defineAsyncComponent, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { useEditorStore, usePageStore } from '@free-code/store';
import type { Action } from '@free-code/types';
// 转换函数走深导入（纯函数）；编辑弹窗从桶入口动态取 —— 桶里带 vue-flow + monaco，不能静态引用
import { flowToEvent } from '@free-code/flow/utils/flowConverter';
import type { FlowMode } from '@free-code/flow';
import { createMultiSelect } from '@/composables/useMultiSelect';
import { resolveCapabilityEvents } from '@/utils/componentEvents';
import { confirmDelete } from '@/utils/confirm';

/** 动作链编辑器，点「可视化编排」时才下载 */
export const FlowEditorDialog = defineAsyncComponent(() =>
  import('@free-code/flow').then((module) => module.FlowEditorDialog),
);

/** 事件/动作编辑状态与写回（面板壳与事件卡片共用） */
export interface EventConfigApi {
  selected: ComputedRef<any>;
  capEvents: ComputedRef<Array<{ value: string; name: string }>>;
  findBinding: (eventName: string) => any;
  /** 数据源 id → 名称（动作摘要显示接口名，找不到时调用方回退显示 id） */
  apiNameOf: (apiId: string) => string | undefined;

  // —— 动作编辑弹窗 ——
  editState: Ref<{ event: { value: string; name: string }; index: number; isNew: boolean } | null>;
  currentAction: ComputedRef<any>;
  openEdit: (event: { value: string; name: string }, index: number) => void;
  closeEdit: () => void;
  onSaved: (payload: { type: string; params: Record<string, any> }) => void;

  // —— 动作新增 / 排序 / 流程编排 ——
  addAction: (event: { value: string; name: string }) => void;
  handleActionReorder: (eventValue: string, from: number, to: number) => void;
  openFlowEditor: (event: { value: string; name: string }) => void;
  flowVisible: Ref<boolean>;
  flowSource: Ref<any>;
  handleFlowSave: (payload: { mode: FlowMode; nodes: any[]; edges: any[] }) => void;

  // —— 卡内多选删除（按事件作用域） ——
  inMulti: (eventValue: string) => boolean;
  isChecked: (eventValue: string, index: number) => boolean;
  selectedCount: (eventValue: string) => number;
  isAllChecked: (eventValue: string, actions: unknown[]) => boolean;
  toggleAll: (eventValue: string, actions: unknown[], value: boolean) => void;
  toggleMulti: (eventValue: string) => void;
  cancelMulti: (eventValue: string) => void;
  toggleCheck: (eventValue: string, index: number) => void;
  removeSelected: (event: { value: string }) => Promise<void>;
}

/**
 * 单个组件的事件绑定与动作编辑：编辑弹窗草稿、卡内多选、拖拽排序与流程回写。
 */
export function useEventConfig(): EventConfigApi {
  const editorStore = useEditorStore();
  const pageStore = usePageStore();

  const apiNameOf = (apiId: string): string | undefined => pageStore.apis?.[apiId]?.name;

  // ===== 流程编辑器状态 =====
  const flowVisible = ref(false);
  const flowSource = ref<any>(null);

  const selected = computed(() => editorStore.selectElementMap);
  const capEvents = computed<Array<{ value: string; name: string }>>(() => resolveCapabilityEvents(selected.value));

  const findBinding = (eventName: string) =>
    (selected.value?.config?.events || []).find((eventBinding: any) => eventBinding.eventName === eventName);

  const commit = () => {
    editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
  };

  const openFlowEditor = (event: { value: string; name: string }) => {
    const binding = findBinding(event.value);
    if (!binding) return;
    flowSource.value = { ...binding };
    flowVisible.value = true;
  };

  const handleFlowSave = (payload: { mode: FlowMode; nodes: any[]; edges: any[] }) => {
    // 从 flow 数据回写到 events
    const binding = findBinding(flowSource.value?.eventName);
    if (binding) {
      const updated = flowToEvent(payload.nodes, payload.edges, binding);
      Object.assign(binding, updated);
      commit();
    }
    flowVisible.value = false;
  };

  // ===== 编辑弹窗状态 =====
  /** isNew=true 表示「添加动作」：不落库，点保存才 push 进 events，取消则什么都不写 */
  const editState = ref<{ event: { value: string; name: string }; index: number; isNew: boolean } | null>(null);
  const currentAction = computed(() => {
    const state = editState.value;
    if (!state || state.isNew) return null;
    return findBinding(state.event.value)?.actions?.[state.index] || null;
  });
  const openEdit = (event: { value: string; name: string }, index: number) => {
    editState.value = { event, index, isNew: false };
  };
  const openAdd = (event: { value: string; name: string }) => {
    editState.value = { event, index: -1, isNew: true };
  };
  const closeEdit = () => {
    editState.value = null;
  };
  /** 弹窗保存：新增动作 push 进 events，编辑动作写回原对象 */
  const onSaved = (payload: { type: string; params: Record<string, any> }) => {
    const state = editState.value;
    if (!state) return;
    if (state.isNew) {
      const binding = ensureBinding(state.event.value, state.event.name);
      binding.actions.push(payload as Action);
    } else {
      const binding = findBinding(state.event.value);
      const action = binding?.actions?.[state.index];
      if (binding && action) Object.assign(action, payload);
    }
    commit();
  };

  const ensureBinding = (eventName: string, labelName: string) => {
    const config = selected.value!.config;
    if (!config.events) config.events = [];
    let binding = config.events.find((eventBinding: any) => eventBinding.eventName === eventName);
    if (!binding) {
      binding = { nickName: labelName, eventName, actions: [] };
      config.events.push(binding);
    }
    return binding;
  };

  /** 添加动作：只打开编辑弹窗（草稿态），点保存才写入 events；取消不落库 */
  const addAction = (event: { value: string; name: string }) => {
    openAdd(event);
  };

  // ===== 卡内多选删除（删除按钮平时不显示，标题处「多选」进入） =====
  const multi = createMultiSelect();

  const removeSelected = async (event: { value: string }) => {
    const count = multi.selectedCount(event.value);
    if (!count) return;
    const ok = await confirmDelete(`确定删除选中的 ${count} 个动作吗？删除后不可恢复。`);
    if (!ok) return;
    const config = selected.value?.config;
    if (!config?.events) return;
    const binding = config.events.find((eventBinding: any) => eventBinding.eventName === event.value);
    if (!binding) return;
    const checkedIndexes = multi.checked[event.value] || {};
    Object.keys(checkedIndexes)
      .map(Number)
      .sort((firstIndex, secondIndex) => secondIndex - firstIndex)
      .forEach((index) => {
        if (checkedIndexes[index]) binding.actions.splice(index, 1);
      });
    if (!binding.actions.length) {
      const index = config.events.indexOf(binding);
      if (index >= 0) config.events.splice(index, 1);
    }
    delete multi.multiMode[event.value];
    delete multi.checked[event.value];
    commit();
  };

  /** 动作拖拽排序：重排该事件绑定下的 actions 数组，决定事件触发时的调用顺序 */
  const handleActionReorder = (eventValue: string, from: number, to: number) => {
    const binding = findBinding(eventValue);
    if (!binding || binding.actions.length < 2) return;
    const [moved] = binding.actions.splice(from, 1);
    binding.actions.splice(to, 0, moved);
    commit();
  };

  return {
    selected,
    capEvents,
    findBinding,
    apiNameOf,

    editState,
    currentAction,
    openEdit,
    closeEdit,
    onSaved,

    addAction,
    handleActionReorder,
    openFlowEditor,
    flowVisible,
    flowSource,
    handleFlowSave,

    inMulti: (eventValue) => !!multi.multiMode[eventValue],
    isChecked: multi.isChecked,
    selectedCount: multi.selectedCount,
    isAllChecked: multi.isAllChecked,
    toggleAll: multi.toggleAll,
    toggleMulti: multi.toggleMulti,
    cancelMulti: multi.cancelMulti,
    toggleCheck: multi.toggleCheck,
    removeSelected,
  };
}
