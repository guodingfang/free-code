import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { ComItemType } from '@free-code/types';
import { useEditorStore } from '@free-code/store';
import DropElement from './components/DropElement';
import { useSyncCanvasDragging } from './composables/useCanvasDragState';
import RootDropZone from './components/RootDropZone';

/** 画布根渲染：遍历根级 elements，空页面给根级拖放区 */
export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    const editorStore = useEditorStore();
    useSyncCanvasDragging();
    return () => {
      if (props.elements.length) {
        return [
          ...props.elements.map((element) => <DropElement key={element.id} element={element} />),
          // 根级末尾追加位：页面已有内容时也能拖一个根级组件到最下方
          editorStore.isPreview ? null : <RootDropZone key="__root_trailing__" trailing />,
        ];
      }
      if (editorStore.isPreview) {
        return null;
      }
      return <RootDropZone />;
    };
  },
});
