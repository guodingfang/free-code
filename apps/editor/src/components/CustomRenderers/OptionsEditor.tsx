import { ElInput } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { getValue, setValue } from '@/utils/nestedModel';

const rowClass = 'flex items-center gap-1.5 mb-1.5';
const hintClass = 'mb-1 text-[11px] leading-4 text-foreground-secondary';

/**
 * 选择类组件的静态选项编辑（apply 到 item.name，默认 config.props.options）。
 * 选项来源在运行时是「接口 / 字典注入的 data → 静态 options」，这里只编辑静态那份。
 */
export default ({ formData, item }: { formData: any; item: SchemaType }) => {
  const path = (item.name ?? 'options') as string | (string | number)[];
  const current = getValue(formData, path);
  const options: any[] = Array.isArray(current) ? current : [];

  const commit = (next: any[]) => setValue(formData, path, next);

  const updateRow = (index: number, key: 'label' | 'value', value: string) => {
    commit(options.map((option, optionIndex) => (optionIndex === index ? { ...option, [key]: value } : option)));
  };

  const addRow = () => {
    const nextIndex = options.length + 1;
    commit([...options, { label: `选项${nextIndex}`, value: String(nextIndex) }]);
  };

  const removeRow = async (index: number) => {
    const target = options[index];
    if (!target) return;
    const ok = await confirmDelete(`确定删除选项「${target.label || target.value || index + 1}」吗？`);
    if (!ok) return;
    commit(options.filter((_, optionIndex) => optionIndex !== index));
  };

  const reorder = (fromIndex: number, toIndex: number) => {
    const next = [...options];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    commit(next);
  };

  return (
    <div class="px-4 mb-2">
      <div class="flex items-center justify-between mb-1">
        <span class="text-[12px]">选项</span>
        <span class="text-[11px] text-foreground-secondary">拖拽排序</span>
      </div>
      <div class={hintClass}>绑定了接口或字典时，运行时以数据为准，这里的静态选项不生效。</div>
      {options.map((option: any, index: number) => (
        <SortableRow key={index} type="FORM_OPTIONS" index={index} draggable onReorder={reorder}>
          {({ drag }: { drag: (element: any) => void }) => (
            <div class={rowClass}>
              <DragHandle drag={drag} />
              <ElInput
                modelValue={option.label ?? ''}
                placeholder="显示文本"
                onUpdate:modelValue={(value: string) => updateRow(index, 'label', value)}
              />
              <ElInput
                modelValue={option.value ?? ''}
                placeholder="取值"
                onUpdate:modelValue={(value: string) => updateRow(index, 'value', value)}
              />
              <Button size="small" text type="danger" onClick={() => void removeRow(index)}>
                删除
              </Button>
            </div>
          )}
        </SortableRow>
      ))}
      <Button class="w-full" type="primary" plain onClick={addRow}>
        + 添加选项
      </Button>
    </div>
  );
};
