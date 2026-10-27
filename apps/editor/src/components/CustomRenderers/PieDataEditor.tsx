import { ElFormItem, ElInput, ElInputNumber } from 'element-plus';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

export default ({ formData }: { formData: any }) => {
  const items = (formData.data as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    items[index][key] = value;
  };

  const handleAdd = () => {
    items.push({ name: '', value: 0 });
  };

  const handleRemove = async (itemIndex: number) => {
    const targetItem = items[itemIndex];
    if (!targetItem) return;
    const ok = await confirmDelete(`确定删除「${targetItem.name || `数据项 ${itemIndex + 1}`}」吗？`);
    if (!ok) return;
    items.splice(itemIndex, 1);
  };

  return (
    <div>
      {items.map((item: any, index: number) => (
        <div key={index} class="mb-2 p-2 border border-border-light rounded">
          <div class="flex justify-between mb-1">
            <span>数据项 {index + 1}</span>
            <Button size="small" type="danger" onClick={() => handleRemove(index)}>
              删除
            </Button>
          </div>
          <ElFormItem class={FormItemStyle} label="名称">
            <ElInput
              modelValue={item.name || ''}
              placeholder="名称"
              onUpdate:modelValue={(value: string) => handleChange(index, 'name', value)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="数值">
            <ElInputNumber
              modelValue={item.value || 0}
              controls-position="right"
              onUpdate:modelValue={(value: number | undefined) => handleChange(index, 'value', value || 0)}
            />
          </ElFormItem>
        </div>
      ))}
      <Button class="w-full" type="primary" plain onClick={handleAdd}>
        + 添加数据项
      </Button>
    </div>
  );
};
