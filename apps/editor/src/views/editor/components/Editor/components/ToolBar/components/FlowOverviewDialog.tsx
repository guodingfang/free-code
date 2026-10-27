import { defineAsyncComponent, defineComponent } from 'vue';
import type { PropType } from 'vue';

/** 流程编辑器（vue-flow + monaco）首屏用不到，点开按钮时才下载 */
const FlowEditorDialog = defineAsyncComponent(() =>
  import('@free-code/flow').then((module) => module.FlowEditorDialog),
);

/** 「数据流」总览弹窗：由工具栏按钮打开，关闭与保存都回到工具栏状态 */
export default defineComponent({
  name: 'ToolBarFlowOverviewDialog',
  props: {
    visible: { type: Boolean, default: false },
    sourceData: { type: Object as PropType<any>, default: null },
    onClose: { type: Function as PropType<() => void>, required: true },
    onSave: { type: Function as PropType<(payload: any) => void>, required: true },
  },
  setup(props) {
    return () => (
      <FlowEditorDialog
        modelValue={props.visible}
        onUpdate:modelValue={(value: boolean) => {
          if (!value) props.onClose();
        }}
        mode="data-mapping"
        flowId="page-data-mapping"
        sourceData={props.sourceData}
        onSave={(payload: any) => props.onSave(payload)}
      />
    );
  },
});
