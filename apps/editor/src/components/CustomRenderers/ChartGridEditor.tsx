import { defineComponent, PropType, ref } from 'vue';
import { ElCollapse, ElCollapseItem, ElFormItem, ElInput, ElMessage, ElMessageBox } from 'element-plus';
import { useDrag, useDrop } from 'vue3-dnd';
import SeriesEditor from './SeriesEditor';
import StructureScriptField from './StructureScriptField';
import { Button } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { confirmDelete } from '@/utils/confirm';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildStructureContext, parseStructureDraft } from '@free-code/ai/drafts';
import type { StructureDraft } from '@free-code/ai/drafts';
import { STRUCTURE_SCENE } from '@free-code/ai/scenes';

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

export default defineComponent({
  name: 'ChartGridEditor',
  props: {
    formData: { type: Object as PropType<any>, required: true },
  },
  setup(props) {
    const fields = useApiResponseFields(props.formData);
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);

    const grids = () => (props.formData.grids as any[]) || [];

    const hasEnabledScript = () =>
      Boolean(String(props.formData?.gridsScript || '').trim()) && props.formData?.gridsScriptEnabled !== false;

    const openAi = async (event: MouseEvent) => {
      // currentTarget 只在事件派发期间有效：await 之后再读已经是 null，
      // 助手弹框靠 anchor 定位（anchor 为空就不渲染），必须先同步取下来
      const anchor = event.currentTarget as HTMLElement | null;
      if (hasEnabledScript()) {
        try {
          await ElMessageBox.confirm(
            '当前已启用结构脚本，AI 生成的是静态图表配置，应用后会关闭脚本（源码保留）。是否继续？',
            '结构脚本已启用',
            { type: 'warning' },
          );
        } catch {
          return;
        }
      }
      aiAnchor.value = anchor;
      aiVisible.value = true;
    };

    const knownKeys = () => (fields.rowKeys.value.length ? fields.rowKeys.value : fields.candidateKeys.value);

    const buildContext = () =>
      buildStructureContext({
        target: 'chart',
        props: props.formData,
        rowKeys: fields.rowKeys.value,
        candidateKeys: fields.candidateKeys.value,
        rows: fields.dataRows.value,
        contract: fields.definition.value?.contract,
      });

    const applyDraft = (value: unknown) => {
      const draft = value as StructureDraft;
      if (!draft.grids?.length) return;
      if (hasEnabledScript()) props.formData.gridsScriptEnabled = false;
      props.formData.grids = draft.grids;
      if (draft.dataField !== undefined) props.formData.dataField = draft.dataField;
      if (draft.xField !== undefined) props.formData.xField = draft.xField;
      ElMessage.success('已替换图表配置');
    };

    const handleAdd = () => {
      grids().push({
        title: '',
        unit: ['', ''],
        series: [{ name: '系列1', type: 'bar', data: [], yAxis: 'left', stack: '', field: '' }],
      });
    };

    const handleReorder = (fromIndex: number, toIndex: number) => {
      const list = grids();
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
    };

    const handleRemove = async (gridIndex: number) => {
      const targetGrid = grids()[gridIndex];
      if (!targetGrid) return;
      const ok = await confirmDelete(`确定删除「${targetGrid.title || `图表 ${gridIndex + 1}`}」吗？`);
      if (!ok) return;
      grids().splice(gridIndex, 1);
    };

    return () => (
      <div class="flex flex-col gap-2 items-center mx-4">
        <ElCollapse class="w-full">
          {grids().map((grid: any, index: number) => (
            <ChartGridItem key={index} grid={grid} index={index} onReorder={handleReorder} onRemove={handleRemove} />
          ))}
        </ElCollapse>
        <div class="flex w-4/5 gap-2">
          <Button class="flex-1" type="primary" plain onClick={handleAdd}>
            + 添加图表
          </Button>
          <Button class="shrink-0" title="AI 生成图表" onClick={(event: MouseEvent) => void openAi(event)}>
            <RenderIcon icon="lucide:sparkles" size={13} />
          </Button>
        </div>
        {/* 结构脚本属于「图表数据」：脚本生成的就是 grids，放在图表列表之后最贴近它的语义 */}
        <div class="w-full">
          <StructureScriptField formData={props.formData} target="chart" />
        </div>
        <AiInlineAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          title="AI 生成图表结构"
          description="根据已绑定接口的样例行/契约，或一句需求，生成图表、系列与坐标轴配置；应用后会替换当前图表。"
          hint="未绑定接口时只能在需求里描述字段。"
          promptPlaceholder="例如：用折线展示每月销售额，增长率放右轴"
          examples={[
            '用样例数据生成：时间字段作为 X 轴，金额用柱状，增长率用右轴折线',
            '只保留一个图表：销售额柱状图 + 订单数折线，单位分别是万元和单',
          ]}
          sceneRule={STRUCTURE_SCENE}
          buildContext={buildContext}
          parse={(done) => parseStructureDraft(done, 'chart', knownKeys())}
          onApply={applyDraft}
        />
      </div>
    );
  },
});
