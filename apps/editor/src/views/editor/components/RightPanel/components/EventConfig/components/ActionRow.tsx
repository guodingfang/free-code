import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElTooltip } from 'element-plus';
import { Button } from '@free-code/ui';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { cn } from '@/utils/cn';
import type { EventConfigApi } from '../composables/useEventConfig';
import { actionRow, checkRow, summary } from '../styles';
import { actionSummary } from '../utils';

/** 单条动作行：拖拽手柄 / 勾选框 + 摘要 + 编辑入口 */
export default defineComponent({
  name: 'EventConfigActionRow',
  props: {
    api: { type: Object as PropType<EventConfigApi>, required: true },
    event: { type: Object as PropType<{ value: string; name: string }>, required: true },
    action: { type: Object as PropType<any>, required: true },
    index: { type: Number, required: true },
    inMulti: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const api = props.api;
      const event = props.event;
      const index = props.index;
      const inMulti = props.inMulti;
      return (
        <SortableRow
          type="EVENT_ACTION"
          index={index}
          draggable={!inMulti}
          onReorder={(from: number, to: number) => api.handleActionReorder(event.value, from, to)}
        >
          {({ drag }: { drag: (element: any) => void }) => (
            <div
              class={cn(actionRow, inMulti && checkRow)}
              onClick={inMulti ? () => api.toggleCheck(event.value, index) : undefined}
            >
              {!inMulti ? <DragHandle drag={drag} /> : null}
              {inMulti ? (
                // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
                <ElCheckbox modelValue={api.isChecked(event.value, index)} style={{ pointerEvents: 'none' }} />
              ) : null}
              <ElTooltip
                content={actionSummary(props.action)}
                placement="top"
                show-after={300}
                // effect 固定 dark：popper 背景用 var(--el-popper-bg-color-dark)、文字用 var(--el-bg-color)，
                // 二者在 html.dark 下被 EP dark css-vars 翻转 → 深色模式自动变成浅底深字（勿改 light，浅底不变会不可读）
                effect="dark"
                style={{ flex: '1', minWidth: '0' }}
              >
                <div class={summary}>{actionSummary(props.action)}</div>
              </ElTooltip>
              {!inMulti ? (
                <Button size="small" onClick={() => api.openEdit(event, index)}>
                  编辑
                </Button>
              ) : null}
            </div>
          )}
        </SortableRow>
      );
    };
  },
});
