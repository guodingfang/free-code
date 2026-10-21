import { ElFormItem, ElInputNumber } from 'element-plus';
import { Button } from '@free-code/ui';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

export default ({ formData }: { formData: any }) => {
  const values = (formData.data as any[]) || [];

  const handleChange = (index: number, value: number) => {
    values[index] = value;
  };

  const handleAdd = () => {
    values.push(0);
  };

  const handleRemove = (index: number) => {
    values.splice(index, 1);
  };

  return (
    <div>
      <div class="grid grid-cols-[1fr_40px] gap-1 items-center">
        {values.map((item: number, index: number) => (
          <>
            <ElFormItem class={FormItemStyle} label={`值 ${index + 1}`} key={index}>
              <ElInputNumber
                modelValue={item}
                onUpdate:modelValue={(value: number | undefined) => handleChange(index, value || 0)}
                controls-position="right"
              />
            </ElFormItem>
            <Button size="small" type="danger" onClick={() => handleRemove(index)}>
              ×
            </Button>
          </>
        ))}
      </div>
      <Button class="w-full" type="primary" plain onClick={handleAdd}>
        + 添加数据
      </Button>
    </div>
  );
};
