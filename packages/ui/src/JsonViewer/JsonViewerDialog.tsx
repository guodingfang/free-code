import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { Dialog } from '../Dialog';
import JsonViewer from './JsonViewer';

/**
 * JsonViewer 放大弹窗：右下角「全屏」按钮触发的放大查看。
 * - 与 CodeEditorDialog 同款模式：expose openDialog 由父组件调用
 * - 弹窗内 JsonViewer 关闭 expandable，避免嵌套弹窗
 */
export default defineComponent({
  name: 'JsonViewerDialog',
  props: {
    title: { type: String, default: '查看数据' },
    value: { type: [Object, Array, String, Number, Boolean] as PropType<any>, default: null },
    expandDepth: { type: Number, default: 1 },
    boxed: { type: Boolean, default: true },
    sort: { type: Boolean, default: false },
    showArrayIndex: { type: Boolean, default: false },
    showDoubleQuotes: { type: Boolean, default: true },
    timeformat: {
      type: Function as PropType<(time: Date | number | string) => string>,
      default: null,
    },
    previewMode: { type: Boolean, default: false },
    width: { type: String, default: '60%' },
    height: { type: String, default: '60vh' },
  },
  setup(props, { expose }) {
    const visible = ref(false);
    const openDialog = () => {
      visible.value = true;
    };
    expose({ openDialog });

    return () => (
      <Dialog
        title={props.title}
        width={props.width}
        modelValue={visible.value}
        onUpdate:modelValue={(value: boolean) => (visible.value = value)}
        appendToBody
        autoHeight
        contentHeight="72vh"
        contentPadding="4px 0 8px 0"
      >
        <JsonViewer
          value={props.value}
          expandDepth={props.expandDepth}
          boxed={props.boxed}
          sort={props.sort}
          showArrayIndex={props.showArrayIndex}
          showDoubleQuotes={props.showDoubleQuotes}
          timeformat={props.timeformat}
          previewMode={props.previewMode}
          height={props.height}
          expandable={false}
        />
      </Dialog>
    );
  },
});
