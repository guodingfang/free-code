import { defineComponent, PropType } from 'vue';
import { ElCollapse, ElCollapseItem, ElFormItem, ElInput } from 'element-plus';
import { useDrag, useDrop } from 'vue3-dnd';
import SeriesEditor from './SeriesEditor';
import StructureScriptField from './StructureScriptField';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';

const FormItemStyle = 'pl-2 pr-2 mb-2!';

const DragHandleStyle =
  'cursor-grab mr-2 text-foreground-secondary text-[14px] select-none shrink-0 active:cursor-grabbing';

/** 单个图表项：拖拽排序 + 折叠标题（标题 / 删除） + 图表配置 */
const ChartGridItem = defineComponent({
  props: {
    grid: { type: Object as PropType<any>, required: true },
    index: { type: Number, required: true },
    onReorder: { type: Function as PropType<(from: number, to: number) => void>, required: true },
    onRemove: { type: Function as PropType<(index: number) => void>, required: true },
  },
  setup(props) {
    const [collect, drag] = useDrag(() => ({
      type: 'CHART_GRID',
      item: () => ({ index: props.index }),
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }));

    const [, drop] = useDrop(() => ({
      accept: 'CHART_GRID',
      hover: (item: { index: number }) => {
        if (item.index !== props.index) {
          props.onReorder(item.index, props.index);
          item.index = props.index; // 交换后更新拖拽源索引
        }
      },
    }));

    const attachRef = (element: any) => {
      drag(drop(element));
    };

    const title = () => props.grid.title || `图表 ${props.index + 1}`;

    return () => (
      <ElCollapseItem
        key={props.index}
        title={title()}
        name={String(props.index)}
        style={{ opacity: collect.value.isDragging ? 0.4 : 1 }}
      >
        {{
          title: () => (
            <div class="flex justify-between items-center gap-1 w-full min-w-0">
              <div ref={attachRef} class="flex items-center min-w-0 flex-1">
                <span class={DragHandleStyle}>⠿</span>
                <span class="truncate" title={title()}>
                  {title()}
                </span>
              </div>
              <Button
                class="mr-2 shrink-0"
                size="small"
                plain
                type="danger"
                onClick={() => props.onRemove(props.index)}
              >
                删除
              </Button>
            </div>
          ),
          default: () => (
            <div>
              <ElFormItem class={FormItemStyle} label="图表标题">
                <ElInput
                  modelValue={props.grid.title || ''}
                  placeholder="图表标题"
                  onUpdate:modelValue={(value: string) => (props.grid.title = value)}
                />
              </ElFormItem>
              <div class="flex gap-y-2">
                <ElFormItem class={FormItemStyle} label="左轴单位">
                  <ElInput
                    modelValue={props.grid.unit?.[0] || ''}
                    placeholder="如: 万元"
                    onUpdate:modelValue={(value: string) => {
                      if (!props.grid.unit) props.grid.unit = ['', ''];
                      props.grid.unit[0] = value;
                    }}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="右轴单位">
                  <ElInput
                    modelValue={props.grid.unit?.[1] || ''}
                    placeholder="如: %"
                    onUpdate:modelValue={(value: string) => {
                      if (!props.grid.unit) props.grid.unit = ['', ''];
                      props.grid.unit[1] = value;
                    }}
                  />
                </ElFormItem>
              </div>
              <SeriesEditor formData={props.grid} />
            </div>
          ),
        }}
      </ElCollapseItem>
    );
  },
});

export default ({ formData }: { formData: any }) => {
  const grids = (formData.grids as any[]) || [];

  const handleAdd = () => {
    grids.push({
      title: '',
      unit: ['', ''],
      series: [{ name: '系列1', type: 'bar', data: [], yAxis: 'left', stack: '', field: '' }],
    });
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    const [moved] = grids.splice(fromIndex, 1);
    grids.splice(toIndex, 0, moved);
  };

  const handleRemove = async (gridIndex: number) => {
    const targetGrid = grids[gridIndex];
    if (!targetGrid) return;
    const ok = await confirmDelete(`确定删除「${targetGrid.title || `图表 ${gridIndex + 1}`}」吗？`);
    if (!ok) return;
    grids.splice(gridIndex, 1);
  };

  return (
    <div class="flex flex-col gap-2 items-center mx-4">
      <ElCollapse class="w-full">
        {grids.map((grid: any, index: number) => (
          <ChartGridItem key={index} grid={grid} index={index} onReorder={handleReorder} onRemove={handleRemove} />
        ))}
      </ElCollapse>
      <Button class="w-4/5" type="primary" plain onClick={handleAdd}>
        + 添加图表
      </Button>
      {/* 结构脚本属于「图表数据」：脚本生成的就是 grids，放在图表列表之后最贴近它的语义 */}
      <div class="w-full">
        <StructureScriptField formData={formData} target="chart" />
      </div>
    </div>
  );
};
