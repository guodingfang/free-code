import { ElCollapse, ElCollapseItem, ElFormItem, ElInput } from 'element-plus';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import SeriesEditor from './SeriesEditor';
import { Button } from '@free-code/ui';

const FormItemStyle = css(cs.pl_x2, cs.pr_x2, cs.mb_x2);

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

  const handleRemove = (index: number) => {
    grids.splice(index, 1);
  };

  return (
    <div class={css(cs.flex, cs.fd_c, cs.gap_x2, cs.ai_c, cs.mx_x4)}>
      <ElCollapse class={css(cs.wid_100)}>
        {grids.map((grid: any, index: number) => (
          <ElCollapseItem key={index} title={grid.title || `图表 ${index + 1}`} name={String(index)}>
            {{
              title: () => (
                <div class={css(cs.flex, cs.jc_sb, cs.ai_c, cs.wid_100)}>
                  <span>{grid.title || `图表 ${index + 1}`}</span>
                  <Button class={css(cs.mr_x2)} size="small" plain type="danger" onClick={() => handleRemove(index)}>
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
                  <div class={css(cs.flex, cs.rg_x2)}>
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
      <Button class={css(cs.wid_80)} type="primary" plain onClick={handleAdd}>
        + 添加图表
      </Button>
    </div>
  );
};
