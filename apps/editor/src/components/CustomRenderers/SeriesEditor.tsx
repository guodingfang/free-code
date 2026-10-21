import { ElColorPicker, ElFormItem, ElInput, ElSelect } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

const seriesCard = css(cs.mb_x2, cs.bw_pt1, {
  padding: '8px',
  borderColor: 'var(--border-color)',
  borderRadius: '4px',
});

const seriesHeader = css(cs.flex, cs.ai_c, cs.gap_x1, cs.mb_x1);

const dragHandleOverride = css({
  fontSize: '16px',
  lineHeight: 1,
  flexShrink: 0,
});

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

  const handleReorder = (from: number, to: number) => {
    if (from === to) return;
    const [moved] = series.splice(from, 1);
    series.splice(to, 0, moved);
  };

  return (
    <div>
      {series.map((item: any, index: number) => (
        <SortableRow key={index} type="CHART_SERIES" index={index} draggable onReorder={handleReorder}>
          {({ drag }: { drag: (element: any) => void }) => (
            <div class={seriesCard}>
              <div class={seriesHeader}>
                <DragHandle drag={drag} />
                <span class={css({ flex: 1 })}>{item.name || `系列 ${index + 1}`}</span>
                <Button size="small" text type="danger" onClick={() => handleRemove(index)}>
                  删除
                </Button>
              </div>
              <ElFormItem class={FormItemStyle} label="数据字段">
                <ElInput
                  modelValue={item.field || ''}
                  placeholder="API 记录字段，如 sales（空则用下方静态数据）"
                  onUpdate:modelValue={(value: string) => handleChange(index, 'field', value)}
                />
              </ElFormItem>
              <ElFormItem class={FormItemStyle} label="名称">
                <ElInput
                  modelValue={item.name || ''}
                  placeholder="系列名称"
                  onUpdate:modelValue={(value: string) => handleChange(index, 'name', value)}
                />
              </ElFormItem>
              <ElFormItem class={FormItemStyle} label="类型">
                <ElSelect
                  modelValue={item.type || 'bar'}
                  onUpdate:modelValue={(value: any) => handleChange(index, 'type', value)}
                  options={[
                    { label: '柱状', value: 'bar' },
                    { label: '折线', value: 'line' },
                  ]}
                />
              </ElFormItem>
              <ElFormItem class={FormItemStyle} label="Y轴">
                <ElSelect
                  modelValue={item.yAxis || 'left'}
                  onUpdate:modelValue={(value: any) => handleChange(index, 'yAxis', value)}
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
                  onUpdate:modelValue={(value: string) => handleChange(index, 'stack', value)}
                />
              </ElFormItem>

              <ElFormItem class={FormItemStyle} label="数据">
                <ElInput
                  modelValue={(item.data || []).join(', ')}
                  placeholder="10, 20, 30, 40"
                  onUpdate:modelValue={(value: string) =>
                    handleChange(
                      index,
                      'data',
                      value
                        .split(',')
                        .map((part: string) => Number(part.trim()))
                        .filter((numericPart: number) => !isNaN(numericPart)),
                    )
                  }
                />
              </ElFormItem>
              <ElFormItem class={FormItemStyle} label="颜色">
                <ElColorPicker
                  modelValue={item.color || ''}
                  onUpdate:modelValue={(value: any) => handleChange(index, 'color', value || undefined)}
                />
              </ElFormItem>
            </div>
          )}
        </SortableRow>
      ))}
      <Button class={css(cs.wid_100)} type="primary" plain onClick={handleAdd}>
        + 添加系列
      </Button>
    </div>
  );
};
