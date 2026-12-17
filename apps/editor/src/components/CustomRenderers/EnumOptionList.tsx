import { defineComponent, PropType } from 'vue';
import { ElColorPicker, ElInput } from 'element-plus';
import MaterialInput from '@/components/MaterialInput';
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
  /** 图标列的图片地址 */
  icon?: string;
}

/**
 * 右栏只有约 355px：值 / 文案 / 颜色三个输入框并排会挤到看不见内容，
 * 改成「值 + 删除」一行、文案一行、颜色一行，每行都够宽。
 */
const itemClass = 'mb-1.5 rounded-lg bg-background-subtle px-2 py-2';
const lineClass = 'flex items-center gap-1.5';
/** 第二行起没有拖拽把手，左边补出把手宽度，输入框才能对齐 */
const indentClass = 'pl-5';
const fieldLabelClass = 'shrink-0 w-8 text-[11px] leading-4 text-foreground-secondary';
const hintClass = 'mt-1 text-[11px] leading-4 text-foreground-disabled';

export default defineComponent({
  name: 'EnumOptionListEditor',
  props: {
    modelValue: { type: Array as PropType<EnumOptionRow[]>, default: () => [] },
    /** 是否给颜色输入：标签列=底色色块，枚举列=文字色 */
    withColor: { type: Boolean, default: false },
    /** 是否给图标输入：图标列 = 图标地址 + 文案 */
    withIcon: { type: Boolean, default: false },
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
      commit([
        ...props.modelValue,
        { value: nextValue, label: `选项${nextValue}`, ...(props.withIcon ? { icon: '' } : {}) },
      ]);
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
              <div class={itemClass}>
                <div class={lineClass}>
                  <DragHandle drag={drag} />
                  <span class={fieldLabelClass}>值</span>
                  <ElInput
                    modelValue={option.value}
                    placeholder="原始值，如 1"
                    style={{ flex: 1 }}
                    onUpdate:modelValue={(value: string) => patch(index, 'value', value ?? '')}
                  />
                  <Button
                    size="small"
                    text
                    type="danger"
                    {...{ title: '删除这条映射', 'aria-label': '删除这条映射' }}
                    onClick={() => removeOption(index)}
                  >
                    删除
                  </Button>
                </div>
                <div class={[lineClass, indentClass, 'mt-1.5'].join(' ')}>
                  <span class={fieldLabelClass}>文案</span>
                  <ElInput
                    modelValue={option.label}
                    placeholder="显示文案"
                    style={{ flex: 1 }}
                    onUpdate:modelValue={(value: string) => patch(index, 'label', value ?? '')}
                  />
                </div>
                {props.withIcon ? (
                  <div class={[lineClass, indentClass, 'mt-1.5'].join(' ')}>
                    <span class={fieldLabelClass}>图标</span>
                    <div class="flex-1 min-w-0">
                      <MaterialInput
                        type="icon"
                        allowElementIcons={false}
                        placeholder="物料图标地址"
                        modelValue={option.icon ?? ''}
                        onUpdate:modelValue={(value: string) => patch(index, 'icon', value ?? '')}
                      />
                    </div>
                  </div>
                ) : null}
                {props.withColor ? (
                  <div class={[lineClass, indentClass, 'mt-1.5'].join(' ')}>
                    <span class={fieldLabelClass}>颜色</span>
                    <ElColorPicker
                      modelValue={option.color || ''}
                      style={{ width: '28px', flex: 'none' }}
                      onUpdate:modelValue={(value: string | null) => patch(index, 'color', value ?? '')}
                    />
                    <ElInput
                      modelValue={option.color ?? ''}
                      placeholder="#67c23a"
                      style={{ flex: 1 }}
                      onUpdate:modelValue={(value: string) => patch(index, 'color', value ?? '')}
                    />
                  </div>
                ) : null}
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
