import { defineComponent } from 'vue';
import { ElScrollbar } from 'element-plus';
import { PanelEmpty } from '@free-code/ui';
import EventActionDialog from './EventActionDialog';
import EventCard from './components/EventCard';
import { FlowEditorDialog, useEventConfig } from './composables/useEventConfig';
import { box } from './styles';

/**
 * 事件配置：动作编辑收敛到 EventActionDialog；删空自动移除事件，动作行可拖拽排序。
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
