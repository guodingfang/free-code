import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button, JsonViewer } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import type { EventConfigApi } from '../composables/useEventConfig';
import { card, cardTitle, emptyHint, label, opRow, spacer, titleRow } from '../styles';
import ActionRow from './ActionRow';

/** 单个事件的卡片：动作行（可拖拽 / 多选）、添加入口与结构预览 */
export default defineComponent({
  name: 'EventConfigCard',
  props: {
    api: { type: Object as PropType<EventConfigApi>, required: true },
    event: { type: Object as PropType<{ value: string; name: string }>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      const event = props.event;
      const actions = api.findBinding(event.value)?.actions || [];
      const inMulti = api.inMulti(event.value);
      const count = api.selectedCount(event.value);
      const all = api.isAllChecked(event.value, actions);
      return (
        <div class={card}>
          <div class={titleRow}>
            <div class={cardTitle}>{event.name}</div>
            <div class={spacer} />
            {inMulti ? (
              <>
                <ElCheckbox
                  modelValue={all}
                  indeterminate={count > 0 && !all}
                  onUpdate:modelValue={(value: CheckboxValueType) =>
                    api.toggleAll(event.value, actions, value === true)
                  }
                >
                  全选
                </ElCheckbox>
                <span class={label}>已选 {count}</span>
              </>
            ) : actions.length ? (
              <Button size="small" text type="primary" onClick={() => api.toggleMulti(event.value)}>
                多选
              </Button>
            ) : null}
          </div>

          {actions.length === 0 ? <div class={emptyHint}>暂无动作</div> : null}
          {actions.map((action: any, index: number) => (
            <ActionRow key={index} api={api} event={event} action={action} index={index} inMulti={inMulti} />
          ))}

          {inMulti ? (
            <div class={opRow}>
              <Button size="small" type="danger" disabled={count === 0} onClick={() => api.removeSelected(event)}>
                删除选中
              </Button>
              <Button size="small" onClick={() => api.cancelMulti(event.value)}>
                取消
              </Button>
            </div>
          ) : (
            <div class="flex items-center gap-2">
              <Button onClick={() => api.addAction(event)}>添加动作</Button>
              {actions.length > 0 && (
                <Button type="primary" plain onClick={() => api.openFlowEditor(event)}>
                  <RenderIcon icon="lucide:workflow" size={13} />
                  可视化
                </Button>
              )}
            </div>
          )}

          <div class={label}>结构</div>
          <div class="h-45">
            <JsonViewer value={api.findBinding(event.value)} expandDepth={1} boxed />
          </div>
        </div>
      );
    };
  },
});
