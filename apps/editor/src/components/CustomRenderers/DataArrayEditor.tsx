import { ElFormItem, ElInputNumber } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { Button } from '@free-code/ui';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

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
      <div class={css({ display: 'grid', gridTemplateColumns: '1fr 40px', gap: '4px', alignItems: 'center' })}>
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
      <Button class={css(cs.wid_100)} type="primary" plain onClick={handleAdd}>
        + 添加数据
      </Button>
    </div>
  );
};
