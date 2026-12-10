import { defineComponent, PropType } from 'vue';
import { ElInput } from 'element-plus';
import { Button } from '@free-code/ui';
import { SortableRow, DragHandle } from '@/components/SortableRow';

/**
 * 枚举映射编辑：原始值 → 展示文案。
 *
 * 只做两列键值对：状态色这类扩展（className）留给后续按需加，
 * 先保证「值能变成中文」这个主诉求，避免一上来堆一堆没人填的字段。
 */

export interface EnumOptionRow {
  value: string;
  label: string;
  /** 标签列的文字色；枚举列不用 */
  color?: string;
}

const rowClass = 'flex items-center gap-1.5 mb-1.5';
const hintClass = 'mt-1 text-[11px] leading-4 text-foreground-disabled';

export default defineComponent({
  name: 'EnumOptionListEditor',
  props: {
    modelValue: { type: Array as PropType<EnumOptionRow[]>, default: () => [] },
    /** 标签列额外给一个颜色输入（枚举列只是纯文本，不需要） */
    withColor: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const commit = (next: EnumOptionRow[]) => emit('update:modelValue', next);

    const patch = (index: number, key: keyof EnumOptionRow, value: string) => {
      commit(
        props.modelValue.map((option, optionIndex) => (optionIndex === index ? { ...option, [key]: value } : option)),
      );
    };

    const addOption = () => {
      const nextValue = String(props.modelValue.length + 1);
      commit([...props.modelValue, { value: nextValue, label: `选项${nextValue}` }]);
    };

    const removeOption = (index: number) => commit(props.modelValue.filter((_, optionIndex) => optionIndex !== index));

    const reorder = (from: number, to: number) => {
      const next = [...props.modelValue];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      commit(next);
    };

    return () => (
      <div>
        {props.modelValue.map((option, index) => (
          <SortableRow key={index} type="TABLE_ENUM_OPTIONS" index={index} draggable onReorder={reorder}>
            {({ drag }: { drag: (element: any) => void }) => (
              <div class={rowClass}>
                <DragHandle drag={drag} />
                <ElInput
                  modelValue={option.value}
                  placeholder="原始值，如 1"
                  style={{ width: '96px', flex: 'none' }}
                  onUpdate:modelValue={(value: string) => patch(index, 'value', value ?? '')}
                />
                <ElInput
                  modelValue={option.label}
                  placeholder="显示文案，如 已生效"
                  style={{ flex: 1 }}
                  onUpdate:modelValue={(value: string) => patch(index, 'label', value ?? '')}
                />
                {props.withColor ? (
                  <ElInput
                    modelValue={option.color ?? ''}
                    placeholder="颜色，如 #67c23a"
                    style={{ width: '120px', flex: 'none' }}
                    onUpdate:modelValue={(value: string) => patch(index, 'color', value ?? '')}
                  />
                ) : null}
                <Button size="small" text type="danger" onClick={() => removeOption(index)}>
                  删除
                </Button>
              </div>
            )}
          </SortableRow>
        ))}
        <Button class="w-full" type="primary" plain onClick={addOption}>
          + 添加映射
        </Button>
        {props.modelValue.length ? <div class={hintClass}>按字符串比对，`1` 与 `"1"` 视为同一个值。</div> : null}
      </div>
    );
  },
});
