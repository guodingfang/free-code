import { defineComponent, type PropType } from 'vue';
import { ChevronsDown, ChevronsUp } from '@free-code/icons';
import type { ToggleState } from '../composables/useJsonViewer';
import { toolBtnClass, toolbarClass } from '../styles';

/** 右下角「展开全部 / 收起全部」悬浮工具栏（hover / 聚焦时才显示） */
export default defineComponent({
  name: 'JsonViewerToolbar',
  props: {
    onToggle: { type: Function as PropType<(state: ToggleState) => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={[toolbarClass, 'json-viewer-toolbar']}>
        <button type="button" class={toolBtnClass} title="展开全部节点" onClick={() => props.onToggle('expand')}>
          <ChevronsDown size={14} />
        </button>
        <button type="button" class={toolBtnClass} title="收起全部节点" onClick={() => props.onToggle('collapse')}>
          <ChevronsUp size={14} />
        </button>
      </div>
    );
  },
});
