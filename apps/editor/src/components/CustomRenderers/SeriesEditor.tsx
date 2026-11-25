import { ElColorPicker, ElInput, ElSelect, ElTooltip } from 'element-plus';
import { Eye, EyeOff, Plus, Trash2 } from '@free-code/icons';
import { cn } from '@/utils/cn';
import { useEditorStore } from '@free-code/store';
import { DragHandle, SortableRow } from '@/components/SortableRow';
import {
  Field,
  addButtonClass,
  dangerIconButtonClass,
  mutedHintClass,
} from '@/views/editor/components/RightPanel/components/common';
import { confirmDelete } from '@/utils/confirm';

const listClass = 'flex flex-col gap-2.5 px-4 mb-3';

const cardClass = 'border border-border-light rounded-lg bg-background-white overflow-hidden';

const cardHeaderClass = 'flex items-center gap-2 h-8 px-2.5 bg-background-subtle border-b border-border-light';

const cardTitleClass =
  'flex-1 min-w-0 overflow-hidden text-[12.5px] font-semibold leading-4 text-foreground text-ellipsis whitespace-nowrap';

const cardBodyClass = 'flex flex-col gap-2 p-2.5';

const fieldGridClass = 'grid grid-cols-2 gap-2';

/** 接口字段已接管取数时，静态数据只是兜底，弱化到不抢注意力 */
const staleStaticDataClass = 'opacity-60';

/** 显隐开关：与卡片头其它图标同等权重，隐藏态用禁用色 */
const visibilityButtonClass =
  'inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-foreground-secondary transition-colors hover:bg-background-hover hover:text-foreground';

export default ({ formData }: { formData: any }) => {
  const editorStore = useEditorStore();
  const series = (formData.series as any[]) || [];
  /** 与各图表运行时的兜底一致：折线图新增系列默认折线，其余图表默认柱状 */
  const defaultSeriesType = editorStore.selectedElement?.type === 'LineChart' ? 'line' : 'bar';

  const handleChange = (index: number, key: string, value: any) => {
    series[index][key] = value;
  };

  const handleAdd = () => {
    series.push({
      name: '系列' + (series.length + 1),
      type: defaultSeriesType,
      data: [],
      yAxis: 'left',
      stack: '',
      field: '',
    });
  };

  const handleRemove = async (seriesIndex: number) => {
    const targetSeries = series[seriesIndex];
    if (!targetSeries) return;
    const ok = await confirmDelete(`确定删除「${targetSeries.name || `系列 ${seriesIndex + 1}`}」吗？`);
    if (!ok) return;
    series.splice(seriesIndex, 1);
  };

  /**
   * 显隐开关：直接改 `formData.series[i].visible`。
   *
   * 本组件被两种形状复用（ChartPro 传单个 grid，折线 / 柱状 / 条形传整个 props），
   * 共同点是 `series` 都是同一份响应式数组，就地写就能同步到画布，不必区分外层。
   * 三态（未设置 = 跟随接口 configField）由运行时 `resolveSeriesVisible` 判定。
   */
  const toggleVisible = (index: number) => {
    const item = series[index];
    if (!item) return;
    item.visible = item.visible === false;
  };

  const handleReorder = (from: number, to: number) => {
    if (from === to) return;
    const [moved] = series.splice(from, 1);
    series.splice(to, 0, moved);
  };

  return (
    <div class={listClass}>
      {series.length === 0 ? <div class={mutedHintClass}>还没有系列，添加后可分别配置数据字段与颜色。</div> : null}
      {series.map((item: any, index: number) => (
        <SortableRow key={index} type="CHART_SERIES" index={index} draggable onReorder={handleReorder}>
          {({ drag }: { drag: (element: any) => void }) => (
            <div class={cardClass}>
              <div class={cardHeaderClass}>
                <DragHandle drag={drag} />
                <ElTooltip
                  content={
                    item.visible === false
                      ? '已隐藏：点击显示该系列'
                      : item.visible === true
                        ? '强制显示中（优先于接口配置字段）：点击隐藏'
                        : '显示中（跟随接口配置字段）：点击隐藏'
                  }
                  placement="top"
                >
                  <button
                    type="button"
                    class={visibilityButtonClass}
                    aria-label={item.visible === false ? '显示该系列' : '隐藏该系列'}
                    onClick={() => toggleVisible(index)}
                  >
                    {item.visible === false ? (
                      <EyeOff size={13} strokeWidth={1.9} />
                    ) : (
                      <Eye size={13} strokeWidth={1.9} />
                    )}
                  </button>
                </ElTooltip>
                <span
                  class={cn(cardTitleClass, item.visible === false ? 'text-foreground-disabled line-through' : '')}
                  title={item.name || `系列 ${index + 1}`}
                >
                  {item.name || `系列 ${index + 1}`}
                </span>
                <ElTooltip content="删除系列" placement="top">
                  <button
                    type="button"
                    class={dangerIconButtonClass}
                    aria-label="删除系列"
                    onClick={() => handleRemove(index)}
                  >
                    <Trash2 size={13} strokeWidth={1.9} />
                  </button>
                </ElTooltip>
              </div>
              <div class={cardBodyClass}>
                <Field label="数据字段" hint="填接口数据行的字段名（如 sales）；留空则用下方静态数据。">
                  <ElInput
                    modelValue={item.field || ''}
                    placeholder="如 sales"
                    onUpdate:modelValue={(value: string) => handleChange(index, 'field', value)}
                  />
                </Field>
                <div class={fieldGridClass}>
                  <Field label="名称">
                    <ElInput
                      modelValue={item.name || ''}
                      placeholder="系列名称"
                      onUpdate:modelValue={(value: string) => handleChange(index, 'name', value)}
                    />
                  </Field>
                  <Field label="类型">
                    <ElSelect
                      modelValue={item.type || defaultSeriesType}
                      onUpdate:modelValue={(value: any) => handleChange(index, 'type', value)}
                      options={[
                        { label: '柱状', value: 'bar' },
                        { label: '折线', value: 'line' },
                      ]}
                    />
                  </Field>
                  <Field label="Y轴">
                    <ElSelect
                      modelValue={item.yAxis || 'left'}
                      onUpdate:modelValue={(value: any) => handleChange(index, 'yAxis', value)}
                      options={[
                        { label: '左轴', value: 'left' },
                        { label: '右轴', value: 'right' },
                      ]}
                    />
                  </Field>
                  <Field label="堆叠组">
                    <ElInput
                      modelValue={item.stack || ''}
                      placeholder="同组名堆叠"
                      onUpdate:modelValue={(value: string) => handleChange(index, 'stack', value)}
                    />
                  </Field>
                </div>
                <Field label="静态数据" hint={item.field ? `已按「${item.field}」从接口取数，静态数据不生效。` : ''}>
                  <ElInput
                    class={item.field ? staleStaticDataClass : ''}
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
                </Field>
                <Field label="颜色" inline>
                  <ElColorPicker
                    modelValue={item.color || ''}
                    onUpdate:modelValue={(value: any) => handleChange(index, 'color', value || undefined)}
                  />
                </Field>
              </div>
            </div>
          )}
        </SortableRow>
      ))}
      <button type="button" class={addButtonClass} onClick={handleAdd}>
        <Plus size={13} strokeWidth={2} />
        添加系列
      </button>
    </div>
  );
};
