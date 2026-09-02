import { ElButton, ElColorPicker, ElFormItem, ElInput, ElSelect } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ formData }: { formData: any }) => {
  const series = (formData.series as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    series[index][key] = value;
  };

  const handleAdd = () => {
    series.push({ name: '系列' + (series.length + 1), type: 'bar', data: [], yAxis: 'left', stack: '', field: '' });
  };

  const handleRemove = (index: number) => {
    series.splice(index, 1);
  };

  return (
    <div>
      {series.map((item: any, index: number) => (
        <div
          key={index}
          class={css(cs.mb_x2, cs.bw_pt1, { padding: '8px', borderColor: 'var(--border-color)', borderRadius: '4px' })}
        >
          <div class={css(cs.flex, cs.jc_sb, cs.mb_x1)}>
            <span>系列 {index + 1}</span>
            <ElButton size="small" type="danger" onClick={() => handleRemove(index)}>
              删除
            </ElButton>
          </div>
          <ElFormItem class={FormItemStyle} label="数据字段">
            <ElInput
              modelValue={item.field || ''}
              placeholder="API 记录字段，如 sales（空则用下方静态数据）"
              onUpdate:modelValue={(v: string) => handleChange(index, 'field', v)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="名称">
            <ElInput
              modelValue={item.name || ''}
              placeholder="系列名称"
              onUpdate:modelValue={(v: string) => handleChange(index, 'name', v)}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="类型">
            <ElSelect
              modelValue={item.type || 'bar'}
              onUpdate:modelValue={(v: any) => handleChange(index, 'type', v)}
              options={[
                { label: '柱状', value: 'bar' },
                { label: '折线', value: 'line' },
              ]}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="Y轴">
            <ElSelect
              modelValue={item.yAxis || 'left'}
              onUpdate:modelValue={(v: any) => handleChange(index, 'yAxis', v)}
              options={[
                { label: '左轴', value: 'left' },
                { label: '右轴', value: 'right' },
              ]}
            />
          </ElFormItem>
          <ElFormItem class={FormItemStyle} label="堆叠组">
            <ElInput
              modelValue={item.stack || ''}
              placeholder="同组名堆叠"
              onUpdate:modelValue={(v: string) => handleChange(index, 'stack', v)}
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
                    .map((n: string) => Number(n.trim()))
                    .filter((n: number) => !isNaN(n)),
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
      <ElButton class={css(cs.wid_100)} type="primary" plain onClick={handleAdd}>
        + 添加系列
      </ElButton>
    </div>
  );
};
