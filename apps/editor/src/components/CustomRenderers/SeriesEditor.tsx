import { ElColorPicker, ElFormItem, ElInput, ElSelect } from 'element-plus';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

const seriesCard = 'mb-2 border border-border p-2 rounded';

const seriesHeader = 'flex items-center gap-1 mb-1';

const dragHandleOverride = 'text-[16px] leading-none shrink-0';

export default ({ formData }: { formData: any }) => {
  const series = (formData.series as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    series[index][key] = value;
  };

  const handleAdd = () => {
    series.push({ name: '系列' + (series.length + 1), type: 'bar', data: [], yAxis: 'left', stack: '', field: '' });
  };

  const handleRemove = async (seriesIndex: number) => {
    const targetSeries = series[seriesIndex];
    if (!targetSeries) return;
    const ok = await confirmDelete(`确定删除「${targetSeries.name || `系列 ${seriesIndex + 1}`}」吗？`);
    if (!ok) return;
    series.splice(seriesIndex, 1);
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
                <span class="flex-1">{item.name || `系列 ${index + 1}`}</span>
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
      <Button class="w-full" type="primary" plain onClick={handleAdd}>
        + 添加系列
      </Button>
    </div>
  );
};
