import { defineComponent, type PropType } from 'vue';
import { Maximize2 } from '@free-code/icons';
import { toolBtnClass } from '../styles';

/** 悬浮工具条里的「展开」按钮：显隐由 wrapClass 控制 */
export default defineComponent({
  name: 'CodeEditorExpandButton',
  props: {
    onOpen: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <button
        type="button"
        class={[toolBtnClass, 'code-editor-tool']}
        title="编辑 / 查看"
        onClick={() => props.onOpen()}
      >
        <Maximize2 size={14} />
      </button>
    );
  },
});
