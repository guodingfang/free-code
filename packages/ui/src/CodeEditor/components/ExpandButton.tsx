import { defineComponent, type PropType } from 'vue';
import { Maximize2 } from '@free-code/icons';
import { expandBtnClass } from '../styles';

/** 右下角「展开」悬浮按钮：悬停/聚焦时由 wrapClass 控制显隐 */
export default defineComponent({
  name: 'CodeEditorExpandButton',
  props: {
    onOpen: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <button
        type="button"
        class={[expandBtnClass, 'code-editor-expand']}
        title="编辑 / 查看"
        onClick={() => props.onOpen()}
      >
        <Maximize2 size={14} />
      </button>
    );
  },
});
