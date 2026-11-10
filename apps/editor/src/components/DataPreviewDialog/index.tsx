import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Dialog, JsonViewer } from '@free-code/ui';

/**
 * 数据项 JSON 预览弹窗；JsonViewer 自带滚动，正文不再包滚动容器。
 */
export default defineComponent({
  name: 'DataPreviewDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '查看数据' },
    value: { type: [Object, Array, String, Number, Boolean] as PropType<any>, default: null },
    expandDepth: { type: Number, default: 2 },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.title}
        width="720px"
        contentPadding="0"
        autoHeight
        contentHeight="62vh"
        scrollable={false}
        align-center
      >
        <JsonViewer
          value={props.value}
          height="62vh"
          boxed={false}
          expandDepth={props.expandDepth}
          expandable={false}
        />
      </Dialog>
    );
  },
});
