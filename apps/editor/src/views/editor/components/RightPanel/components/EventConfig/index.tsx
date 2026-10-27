import { defineComponent } from 'vue';
import { ElScrollbar } from 'element-plus';
import { PanelEmpty } from '@free-code/ui';
import EventActionDialog from './EventActionDialog';
import EventCard from './components/EventCard';
import { FlowEditorDialog, useEventConfig } from './composables/useEventConfig';
import { box } from './styles';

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
    const api = useEventConfig();

    return () => {
      if (!api.selected.value) {
        return (
          <PanelEmpty
            icon="lucide:mouse-pointer-click"
            title="未选中组件"
            hint="在画布或页面大纲中选择组件后配置事件"
          />
        );
      }
      if (!api.capEvents.value.length) {
        return <PanelEmpty icon="lucide:zap" title="该组件没有可配置事件" hint="组件声明的事件会出现在这里" />;
      }
      return (
        <ElScrollbar class="flex flex-col h-full">
          <div class={box}>
            {api.capEvents.value.map((event) => (
              <EventCard key={event.value} api={api} event={event} />
            ))}

            <EventActionDialog
              modelValue={!!api.editState.value}
              eventName={api.editState.value?.event.name || ''}
              action={api.currentAction.value}
              onUpdate:modelValue={(value: boolean) => {
                if (!value) api.closeEdit();
              }}
              onSaved={api.onSaved}
            />

            {api.flowVisible.value && (
              <FlowEditorDialog
                modelValue={api.flowVisible.value}
                onUpdate:modelValue={(value: boolean) => {
                  api.flowVisible.value = value;
                }}
                mode="event-chain"
                sourceData={api.flowSource.value}
                onSave={api.handleFlowSave}
              />
            )}
          </div>
        </ElScrollbar>
      );
    };
  },
});
