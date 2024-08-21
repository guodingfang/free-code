import { defineComponent } from 'vue';
import FreeRender from '@/packages/FreeRender';
import { useEditorStore } from '@/store/modules/editor';

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    return () => (
      <>
        <FreeRender elements={editorStore.elements || []} />
      </>
    );
  },
});
