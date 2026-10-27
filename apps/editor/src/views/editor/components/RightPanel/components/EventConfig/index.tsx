import { computed, defineAsyncComponent, defineComponent, reactive, ref } from 'vue';
import { ElCheckbox, ElScrollbar, ElTooltip } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { useEditorStore } from '@free-code/store';
import type { Action } from '@free-code/types';
import { Button, JsonViewer, PanelEmpty } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
// 转换函数走深导入（纯函数）；编辑弹窗从桶入口动态取 —— 桶里带 vue-flow + monaco，不能静态引用
import { flowToEvent } from '@free-code/flow/utils/flowConverter';
import type { FlowMode } from '@free-code/flow';
import EventActionDialog from './EventActionDialog';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { resolveCapabilityEvents } from '@/utils/componentEvents';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';

/** 动作链编辑器，点「可视化编排」时才下载 */
const FlowEditorDialog = defineAsyncComponent(() =>
  import('@free-code/flow').then((module) => module.FlowEditorDialog),
);

const box = 'p-3 flex flex-col gap-3';
const label = 'text-[12px] text-foreground-secondary';
const card = 'border border-border-light rounded-lg p-3 flex flex-col gap-2 bg-background';
const cardTitle = 'text-[13px] font-semibold text-foreground-emphasis';
const titleRow = 'flex items-center gap-2 h-8';
const spacer = 'flex-1';
const actionRow = 'h-8 flex items-center gap-2 bg-background rounded';
/** 多选模式下的动作行：整行可点，hover 反馈 */
const checkRow = 'cursor-pointer transition-[background-color] duration-150 hover:bg-background-hover';
const opRow = 'flex items-center';
/** 动作摘要：单行、超长省略号（flex 弹性收缩由 tooltip 外层承担），不自动换行 */
const summary = 'text-[12px] overflow-hidden text-ellipsis whitespace-nowrap w-full';
const emptyHint = 'text-[12px] text-foreground-disabled py-1';

/**
 * 事件配置面板：只做结构展示（事件卡片 + 动作摘要 + JsonViewer 总览），
 * 具体动作编辑全部收敛到 EventActionDialog（Dialog + FormList）。
 *
 * 交互（空间有限改造）：
 * - 平时动作行只保留「编辑」，删除按钮不常驻；
 * - 每个事件卡片标题右侧提供「多选」入口，进入后该卡片动作行出现勾选框；
 * - 卡片内可 全选/勾选 动作 → 「删除选中」批量删除，或「取消」退出多选；
 * - 某事件动作删空后自动移除该事件绑定；
 * - 动作行可拖拽排序（决定事件触发时的调用顺序），多选模式下禁用拖拽。
 */
export default defineComponent({
  setup() {
    const editorStore = useEditorStore();

    // ===== 流程编辑器状态 =====
    const flowVisible = ref(false);
    const flowSource = ref<any>(null);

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

    const selected = computed(() => editorStore.selectElementMap);
    const capEvents = computed<Array<{ value: string; name: string }>>(() => resolveCapabilityEvents(selected.value));

    const findBinding = (eventName: string) =>
      (selected.value?.config?.events || []).find((eventBinding) => eventBinding.eventName === eventName);

    const commit = () => {
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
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
      let binding = config.events.find((eventBinding) => eventBinding.eventName === eventName);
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
    /** 事件 value → 是否处于多选模式 */
    const multiMode = reactive<Record<string, boolean>>({});
    /** 事件 value → 动作索引 → 是否勾选 */
    const checked = reactive<Record<string, Record<number, boolean>>>({});

    const toggleMulti = (eventValue: string) => {
      multiMode[eventValue] = !multiMode[eventValue];
      if (multiMode[eventValue]) checked[eventValue] = {};
      else delete checked[eventValue];
    };
    const cancelMulti = (eventValue: string) => {
      delete multiMode[eventValue];
      delete checked[eventValue];
    };
    const isChecked = (eventValue: string, index: number) => !!checked[eventValue]?.[index];
    const toggleCheck = (eventValue: string, index: number) => {
      if (!checked[eventValue]) checked[eventValue] = {};
      checked[eventValue][index] = !checked[eventValue][index];
    };
    const selectedCount = (eventValue: string) => Object.values(checked[eventValue] || {}).filter(Boolean).length;
    const isAllChecked = (eventValue: string, actions: unknown[]) =>
      actions.length > 0 && actions.every((_, index) => !!checked[eventValue]?.[index]);
    const toggleAll = (eventValue: string, actions: unknown[], value: boolean) => {
      if (!checked[eventValue]) checked[eventValue] = {};
      actions.forEach((_, index) => (checked[eventValue][index] = value));
    };

    /** 批量删除勾选动作（带二次确认）；某事件动作删空后移除该事件绑定 */
    const removeSelected = async (event: { value: string }) => {
      const count = selectedCount(event.value);
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个动作吗？删除后不可恢复。`);
      if (!ok) return;
      const config = selected.value?.config;
      if (!config?.events) return;
      const binding = config.events.find((eventBinding) => eventBinding.eventName === event.value);
      if (!binding) return;
      const checkedIndexes = checked[event.value] || {};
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
      delete multiMode[event.value];
      delete checked[event.value];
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

    /** 动作摘要文本 */
    const actionSummary = (action: any): string => {
      const params = action?.params || {};
      if (action?.type === 'message') return `消息提示 · ${params.content || '(空)'}`;
      if (action?.type === 'resetVariable') {
        const paths: string[] = Array.isArray(params.paths) ? params.paths : params.path ? [params.path] : [];
        if (!paths.length) return '重置变量 · (未选变量)';
        const shown = paths.slice(0, 3).join('、');
        return `重置变量 · ${shown}${paths.length > 3 ? ` 等 ${paths.length} 项` : ''}`;
      }
      return `${action?.type === 'refresh' ? '刷新接口' : '调用接口'} · ${params.apiId || '(未选数据源)'}`;
    };

    return () => {
      if (!selected.value) {
        return (
          <PanelEmpty
            icon="lucide:mouse-pointer-click"
            title="未选中组件"
            hint="在画布或页面大纲中选择组件后配置事件"
          />
        );
      }
      if (!capEvents.value.length) {
        return <PanelEmpty icon="lucide:zap" title="该组件没有可配置事件" hint="组件声明的事件会出现在这里" />;
      }
      return (
        <ElScrollbar class="flex flex-col h-full">
          <div class={box}>
            {capEvents.value.map((event) => {
              const actions = findBinding(event.value)?.actions || [];
              const inMulti = !!multiMode[event.value];
              const count = selectedCount(event.value);
              const all = isAllChecked(event.value, actions);
              return (
                <div key={event.value} class={card}>
                  <div class={titleRow}>
                    <div class={cardTitle}>{event.name}</div>
                    <div class={spacer} />
                    {inMulti ? (
                      <>
                        <ElCheckbox
                          modelValue={all}
                          indeterminate={count > 0 && !all}
                          onUpdate:modelValue={(value: CheckboxValueType) =>
                            toggleAll(event.value, actions, value === true)
                          }
                        >
                          全选
                        </ElCheckbox>
                        <span class={label}>已选 {count}</span>
                      </>
                    ) : actions.length ? (
                      <Button size="small" text type="primary" onClick={() => toggleMulti(event.value)}>
                        多选
                      </Button>
                    ) : null}
                  </div>

                  {actions.length === 0 ? <div class={emptyHint}>暂无动作</div> : null}
                  {actions.map((action, index) => (
                    <SortableRow
                      type="EVENT_ACTION"
                      key={index}
                      index={index}
                      draggable={!inMulti}
                      onReorder={(from: number, to: number) => handleActionReorder(event.value, from, to)}
                    >
                      {({ drag }: { drag: (element: any) => void }) => (
                        <div
                          class={cn(actionRow, inMulti && checkRow)}
                          onClick={inMulti ? () => toggleCheck(event.value, index) : undefined}
                        >
                          {!inMulti ? <DragHandle drag={drag} /> : null}
                          {inMulti ? (
                            // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
                            <ElCheckbox modelValue={isChecked(event.value, index)} style={{ pointerEvents: 'none' }} />
                          ) : null}
                          <ElTooltip
                            content={actionSummary(action)}
                            placement="top"
                            show-after={300}
                            // effect 固定 dark：popper 背景用 var(--el-popper-bg-color-dark)、文字用 var(--el-bg-color)，
                            // 二者在 html.dark 下被 EP dark css-vars 翻转 → 深色模式自动变成浅底深字（勿改 light，浅底不变会不可读）
                            effect="dark"
                            style={{ flex: '1', minWidth: '0' }}
                          >
                            <div class={summary}>{actionSummary(action)}</div>
                          </ElTooltip>
                          {!inMulti ? (
                            <Button size="small" onClick={() => openEdit(event, index)}>
                              编辑
                            </Button>
                          ) : null}
                        </div>
                      )}
                    </SortableRow>
                  ))}

                  {inMulti ? (
                    <div class={opRow}>
                      <Button size="small" type="danger" disabled={count === 0} onClick={() => removeSelected(event)}>
                        删除选中
                      </Button>
                      <Button size="small" onClick={() => cancelMulti(event.value)}>
                        取消
                      </Button>
                    </div>
                  ) : (
                    <div class="flex items-center gap-2">
                      <Button onClick={() => addAction(event)}>添加动作</Button>
                      {actions.length > 0 && (
                        <Button type="primary" plain onClick={() => openFlowEditor(event)}>
                          <RenderIcon icon="lucide:workflow" size={13} />
                          可视化
                        </Button>
                      )}
                    </div>
                  )}

                  <div class={label}>结构</div>
                  <div class="h-45">
                    <JsonViewer value={findBinding(event.value)} expandDepth={1} boxed />
                  </div>
                </div>
              );
            })}

            <EventActionDialog
              modelValue={!!editState.value}
              eventName={editState.value?.event.name || ''}
              action={currentAction.value}
              onUpdate:modelValue={(value: boolean) => {
                if (!value) closeEdit();
              }}
              onSaved={onSaved}
            />

            {flowVisible.value && (
              <FlowEditorDialog
                modelValue={flowVisible.value}
                onUpdate:modelValue={(value: boolean) => {
                  flowVisible.value = value;
                }}
                mode="event-chain"
                sourceData={flowSource.value}
                onSave={handleFlowSave}
              />
            )}
          </div>
        </ElScrollbar>
      );
    };
  },
});
