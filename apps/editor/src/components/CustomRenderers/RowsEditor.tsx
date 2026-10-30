import { ElInput, ElInputNumber } from 'element-plus';
import type { SchemaType } from '@free-code/types';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { getValue, setValue } from '@/utils/nestedModel';

interface RowField {
  key: string;
  placeholder?: string;
  type?: 'input' | 'number';
  /** 2 列网格里占几列：默认 2（整行），1 表示与下一个字段并排 */
  span?: 1 | 2;
  /** 数字字段的下限 */
  min?: number;
}

const gridClass = 'grid grid-cols-2 gap-1.5 flex-1 min-w-0';
const hintClass = 'mb-1 text-[11px] leading-4 text-foreground-secondary';

/**
 * 通用行列表编辑（步骤项 / 描述条目 / 列表条目）：apply 到 item.name，
 * 行的字段由 item.props.fields 声明，新增行取 item.props.newRow 的默认值。
 */
export default ({ formData, item }: { formData: any; item: SchemaType }) => {
  const path = (item.name ?? 'items') as string | (string | number)[];
  const current = getValue(formData, path);
  const rows: any[] = Array.isArray(current) ? current : [];
  const fields: RowField[] = Array.isArray(item.props?.fields) ? item.props.fields : [];
  const dndType = String(item.props?.dndType ?? 'ROWS_EDITOR');

  const commit = (next: any[]) => setValue(formData, path, next);

  const updateRow = (index: number, key: string, value: any) => {
    commit(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row)));
  };

  const addRow = () => {
    const preset = item.props?.newRow && typeof item.props.newRow === 'object' ? item.props.newRow : {};
    commit([...rows, { ...preset }]);
  };

  const removeRow = async (index: number) => {
    const target = rows[index];
    if (!target) return;
    const label = target.title || target.label || index + 1;
    const ok = await confirmDelete(`确定删除「${label}」吗？`);
    if (!ok) return;
    commit(rows.filter((_, rowIndex) => rowIndex !== index));
  };

  const reorder = (fromIndex: number, toIndex: number) => {
    const next = [...rows];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    commit(next);
  };

  const renderField = (row: any, rowIndex: number, field: RowField) => {
    if (field.type === 'number') {
      return (
        <ElInputNumber
          class="w-full"
          controlsPosition="right"
          min={field.min ?? 0}
          placeholder={field.placeholder}
          modelValue={row[field.key]}
          onUpdate:modelValue={(value: number | undefined) => updateRow(rowIndex, field.key, value)}
        />
      );
    }
    return (
      <ElInput
        placeholder={field.placeholder}
        modelValue={row[field.key] ?? ''}
        onUpdate:modelValue={(value: string) => updateRow(rowIndex, field.key, value)}
      />
    );
  };

  return (
    <div class="px-4 mb-2">
      <div class="flex items-center justify-between mb-1">
        <span class="text-[12px]">{item.label || '条目'}</span>
        <span class="text-[11px] text-foreground-secondary">拖拽排序</span>
      </div>
      {item.props?.hint ? <div class={hintClass}>{item.props.hint}</div> : null}
      {rows.map((row: any, index: number) => (
        <SortableRow key={index} type={dndType} index={index} draggable onReorder={reorder}>
          {({ drag }: { drag: (element: any) => void }) => (
            <div class="flex items-start gap-1.5 mb-1.5">
              <div class="pt-2">
                <DragHandle drag={drag} />
              </div>
              <div class={gridClass}>
                {fields.map((field) => (
                  <div class={field.span === 1 ? 'col-span-1' : 'col-span-2'} key={field.key}>
                    {renderField(row, index, field)}
                  </div>
                ))}
              </div>
              <Button class="mt-0.5" size="small" text type="danger" onClick={() => void removeRow(index)}>
                删除
              </Button>
            </div>
          )}
        </SortableRow>
      ))}
      <Button class="w-full" type="primary" plain onClick={addRow}>
        {item.props?.addLabel || '+ 添加条目'}
      </Button>
    </div>
  );
};
