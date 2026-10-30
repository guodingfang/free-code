import { defineComponent, type PropType } from 'vue';
import { AlignLeft } from '@free-code/icons';
import { toolBtnClass } from '../styles';

/** 悬浮工具条里的「格式化」按钮：显隐由 wrapClass 控制；快捷键沿用 monaco 自带的 Shift+Alt+F。 */
export default defineComponent({
  name: 'CodeEditorFormatButton',
  props: {
    onFormat: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    return () => (
      <button
        type="button"
        class={[toolBtnClass, 'code-editor-tool']}
        title="格式化文档（Shift+Alt+F）"
        onClick={() => props.onFormat()}
      >
        <AlignLeft size={14} />
      </button>
    );
  },
});
