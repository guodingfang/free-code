import { ElButton, ElFormItem, ElInputNumber } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ formData }: { formData: any }) => {
  const arr = (formData.data as any[]) || [];

  const handleChange = (index: number, value: number) => {
    arr[index] = value;
  };

  const handleAdd = () => {
    arr.push(0);
  };

  const handleRemove = (index: number) => {
    arr.splice(index, 1);
  };

  return (
    <div>
      <div class={css({ display: 'grid', gridTemplateColumns: '1fr 40px', gap: '4px', alignItems: 'center' })}>
        {arr.map((item: number, index: number) => (
          <>
            <ElFormItem class={FormItemStyle} label={`值 ${index + 1}`} key={index}>
              <ElInputNumber modelValue={item} onUpdate:modelValue={(v: number | undefined) => handleChange(index, v || 0)} controls-position="right" />
            </ElFormItem>
            <ElButton size="small" type="danger" onClick={() => handleRemove(index)}>×</ElButton>
          </>
        ))}
      </div>
      <ElButton class={css(cs.wid_100)} type="primary" plain onClick={handleAdd}>+ 添加数据</ElButton>
    </div>
  );
};
