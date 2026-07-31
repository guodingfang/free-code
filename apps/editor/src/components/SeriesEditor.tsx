import { ElButton, ElColorPicker, ElFormItem, ElInput } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ formData }: { formData: any }) => {
  const series = (formData.series as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    series[index][key] = value;
  };

  const handleAdd = () => {
    series.push({ name: '系列' + (series.length + 1), data: [] });
  };

  const handleRemove = (index: number) => {
    series.splice(index, 1);
  };

  return (
    <div class={css(cs.flex, cs.fd_c, cs.ai_c, cs.gap_x2)}>
      {series.map((item: any, index: number) => (
        <div key={index} class={css(cs.mb_x2, { padding: '8px', border: '1px solid #ebeef5', borderRadius: '4px' })}>
          <div class={css(cs.flex, cs.jc_sb, cs.mb_x1)}>
            <span>系列 {index + 1}</span>
            <ElButton size="small" type="danger" onClick={() => handleRemove(index)}>
              删除
            </ElButton>
          </div>
          <ElFormItem class={FormItemStyle} label="名称">
            <ElInput
              modelValue={item.name || ''}
              placeholder="系列名称"
              onUpdate:modelValue={(v: string) => handleChange(index, 'name', v)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="数据">
            <ElInput
              modelValue={(item.data || []).join(', ')}
              placeholder="10, 20, 30, 40"
              onUpdate:modelValue={(v: string) =>
                handleChange(
                  index,
                  'data',
                  v
                    .split(',')
                    .map((n) => Number(n.trim()))
                    .filter((n) => !isNaN(n)),
                )
              }
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="颜色">
            <ElColorPicker
              modelValue={item.color || ''}
              onUpdate:modelValue={(v: any) => handleChange(index, 'color', v || undefined)}
            />
          </ElFormItem>
        </div>
      ))}
      <ElButton class={css(cs.wid_80)} type="primary" plain onClick={handleAdd}>
        + 添加系列
      </ElButton>
    </div>
  );
};
