import { ElCollapse, ElCollapseItem, ElFormItem, ElInput } from 'element-plus';
import SeriesEditor from './SeriesEditor';
import StructureScriptField from './StructureScriptField';
import { Button } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';

const FormItemStyle = 'pl-2 pr-2 mb-2!';

export default ({ formData }: { formData: any }) => {
  const grids = (formData.grids as any[]) || [];

  const handleChange = (index: number, key: string, value: any) => {
    grids[index][key] = value;
  };

  const handleAdd = () => {
    grids.push({
      title: '',
      unit: ['', ''],
      series: [{ name: '系列1', type: 'bar', data: [], yAxis: 'left', stack: '', field: '' }],
    });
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
          <ElCollapseItem key={index} title={grid.title || `图表 ${index + 1}`} name={String(index)}>
            {{
              title: () => (
                <div class="flex justify-between items-center w-full">
                  <span>{grid.title || `图表 ${index + 1}`}</span>
                  <Button class="mr-2" size="small" plain type="danger" onClick={() => handleRemove(index)}>
                    删除
                  </Button>
                </div>
              ),
              default: () => (
                <div>
                  <ElFormItem class={FormItemStyle} label="图表标题">
                    <ElInput
                      modelValue={grid.title || ''}
                      placeholder="图表标题"
                      onUpdate:modelValue={(value: string) => handleChange(index, 'title', value)}
                    />
                  </ElFormItem>
                  <div class="flex gap-y-2">
                    <ElFormItem class={FormItemStyle} label="左轴单位">
                      <ElInput
                        modelValue={grid.unit?.[0] || ''}
                        placeholder="如: 万元"
                        onUpdate:modelValue={(value: string) => {
                          if (!grid.unit) grid.unit = ['', ''];
                          grid.unit[0] = value;
                        }}
                      />
                    </ElFormItem>
                    <ElFormItem class={FormItemStyle} label="右轴单位">
                      <ElInput
                        modelValue={grid.unit?.[1] || ''}
                        placeholder="如: %"
                        onUpdate:modelValue={(value: string) => {
                          if (!grid.unit) grid.unit = ['', ''];
                          grid.unit[1] = value;
                        }}
                      />
                    </ElFormItem>
                  </div>
                  <SeriesEditor formData={grid} />
                </div>
              ),
            }}
          </ElCollapseItem>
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
