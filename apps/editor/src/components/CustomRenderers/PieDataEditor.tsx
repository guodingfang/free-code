import { ElFormItem, ElInput, ElInputNumber } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { Button } from '@free-code/ui';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ formData }: { formData: any }) => {
  const items = (formData.data as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    items[index][key] = value;
  };

  const handleAdd = () => {
    items.push({ name: '', value: 0 });
  };

  const handleRemove = (index: number) => {
    items.splice(index, 1);
  };

  return (
    <div>
      {items.map((item: any, index: number) => (
        <div key={index} class={css(cs.mb_x2, { padding: '8px', border: '1px solid #ebeef5', borderRadius: '4px' })}>
          <div class={css(cs.flex, cs.jc_sb, cs.mb_x1)}>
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
      <Button class={css(cs.wid_100)} type="primary" plain onClick={handleAdd}>
        + 添加数据项
      </Button>
    </div>
  );
};
