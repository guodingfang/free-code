import { defineComponent, PropType } from 'vue';
import { ElButton, ElInput, ElMessage, ElSelect, ElOption } from 'element-plus';
import type { Action, TableActionButton } from '@free-code/types';
import { Button } from '@free-code/ui';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import ActionEditorButton from './ActionEditorButton';

/**
 * 表格「操作列」的按钮列表编辑。
 *
 * 动作复用事件系统的 `Action`：与组件事件同一套编辑器（`EventActionDialog`），
 * 这样「调接口 / 刷新 / 提示 / 改变量」两处能力一致，用户不用学第二套。
 */

const rowClass = 'flex flex-col gap-1.5 rounded-lg bg-background-subtle px-2 py-2';
const lineClass = 'flex items-center gap-1.5';
const hintClass = 'text-[11px] leading-4 text-foreground-disabled';
const indentClass = 'pl-8';

const BUTTON_TYPE_OPTIONS = [
  { value: 'primary', label: '主要' },
  { value: 'danger', label: '危险' },
  { value: 'success', label: '成功' },
  { value: 'warning', label: '警告' },
  { value: 'info', label: '信息' },
];

const createButton = (): TableActionButton => ({
  label: '按钮',
  type: 'primary',
  link: true,
  confirmText: '',
  actions: [],
});

export default defineComponent({
  name: 'TableActionButtonsEditor',
  props: {
    modelValue: { type: Array as PropType<TableActionButton[]>, default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const commit = (next: TableActionButton[]) => emit('update:modelValue', next);

    const patch = (index: number, key: keyof TableActionButton, value: any) => {
      commit(
        props.modelValue.map((button, buttonIndex) => (buttonIndex === index ? { ...button, [key]: value } : button)),
      );
    };

    const addButton = () => {
      if (props.modelValue.length >= 6) {
        ElMessage.warning('一列最多 6 个按钮，再多会挤掉数据列');
        return;
      }
      commit([...props.modelValue, createButton()]);
    };

    const removeButton = (index: number) => commit(props.modelValue.filter((_, buttonIndex) => buttonIndex !== index));

    const reorder = (from: number, to: number) => {
      const next = [...props.modelValue];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      commit(next);
    };

    /**
     * 动作可以有多条，按顺序执行。
     * 「编辑 / 查看」这类按钮必须先 setVariable 存入当前行、再 setVariable 打开弹框，
     * 单动作表达不了；「删除」只要一条 callApi。
     */
    const setAction = (index: number, actionIndex: number, action: Action | null) => {
      const current = props.modelValue[index]?.actions ?? [];
      const next = action
        ? current.map((item, i) => (i === actionIndex ? action : item))
        : current.filter((_, i) => i !== actionIndex);
      patch(index, 'actions', next);
    };

    const addAction = (index: number) => {
      const current = props.modelValue[index]?.actions ?? [];
      patch(index, 'actions', [...current, { type: 'message', params: { message: '请配置动作' } }]);
    };

    return () => (
      <div class="flex flex-col gap-1.5">
        {props.modelValue.map((button, index) => (
          <SortableRow key={index} type="TABLE_ACTION_BUTTONS" index={index} draggable onReorder={reorder}>
            {({ drag }: { drag: (element: any) => void }) => (
              <div class={rowClass}>
                <div class={lineClass}>
                  <DragHandle drag={drag} />
                  <ElInput
                    modelValue={button.label}
                    placeholder="按钮文字，如 编辑"
                    style={{ flex: 1 }}
                    onUpdate:modelValue={(value: string) => patch(index, 'label', value ?? '')}
                  />
                  <ElSelect
                    modelValue={button.type || 'primary'}
                    style={{ width: '88px', flex: 'none' }}
                    onChange={(value: string) => patch(index, 'type', value)}
                  >
                    {BUTTON_TYPE_OPTIONS.map((option) => (
                      <ElOption key={option.value} value={option.value} label={option.label} />
                    ))}
                  </ElSelect>
                  <Button size="small" text type="danger" onClick={() => removeButton(index)}>
                    删除
                  </Button>
                </div>
                <div class={lineClass}>
                  <ElInput
                    modelValue={button.confirmText || ''}
                    placeholder="二次确认文案，留空则不确认"
                    style={{ flex: 1 }}
                    onUpdate:modelValue={(value: string) => patch(index, 'confirmText', value ?? '')}
                  />
                </div>
                {(button.actions?.length ? button.actions : [null]).map((action, actionIndex) => (
                  <div class={lineClass} key={actionIndex}>
                    <span class={hintClass}>{actionIndex === 0 ? '动作' : `第 ${actionIndex + 1} 步`}</span>
                    <ActionEditorButton
                      action={action as Action | null}
                      onSaved={(next: Action | null) => setAction(index, actionIndex, next)}
                    />
                    {button.actions && button.actions.length > 1 ? (
                      <Button size="small" text type="danger" onClick={() => setAction(index, actionIndex, null)}>
                        移除
                      </Button>
                    ) : null}
                  </div>
                ))}
                <div class={[lineClass, indentClass].join(' ')}>
                  <Button size="small" text type="primary" onClick={() => addAction(index)}>
                    + 追加一步动作
                  </Button>
                </div>
              </div>
            )}
          </SortableRow>
        ))}
        <Button class="w-full" type="primary" plain onClick={addButton}>
          + 添加操作按钮
        </Button>
        {props.modelValue.length ? <div class={hintClass}>动作参数里用 {'{{ $event.row.xxx }}'} 取当前行。</div> : null}
      </div>
    );
  },
});
