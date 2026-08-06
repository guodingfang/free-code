import { defineComponent, ref } from 'vue';
import EditorFreeRender from '@/components/EditorFreeRender';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { Tool, ToolBar } from './components';
import { debounce } from 'lodash-es';
import { useEditorStore, usePageStore } from '@free-code/store';

export default defineComponent({
  setup() {
    const editorRef = ref();
    const hoverTarget = ref<HTMLElement | null>(null);
    const pageWidth = ref<number>(1268);

    const editorStore = useEditorStore();
    const pageStore = usePageStore();

    const handleMouseover = debounce((event: MouseEvent) => {
      event.stopPropagation();
      const target = event.target as HTMLElement;
      const targetDom = target.closest('[data-id]') as HTMLElement;
      if (targetDom) {
        const componentId = targetDom?.dataset.id as string;
        if (editorStore.selectedElement?.id === componentId) {
          hoverTarget.value = null;
        } else if (componentId !== hoverTarget.value?.dataset?.id) {
          hoverTarget.value = targetDom;
        }
      } else {
        hoverTarget.value = null;
      }
    }, 150);

    const handleClick = (event: MouseEvent) => {
      event.stopPropagation();
      const target = event.target as HTMLElement;
      const targetDom = target.closest('[data-id]') as HTMLElement;
      if (targetDom) {
        const componentId = targetDom?.dataset.id as string;
        if (editorStore.selectedElement?.id === componentId) return;
        editorStore.setSelectedElement({
          id: componentId,
          type: targetDom?.dataset.type,
        });
        hoverTarget.value = null;
      } else {
        editorStore.setSelectedElement(null);
      }
    };

    const handleChangePageWidth = (width: number) => {
      pageWidth.value = width;
    };

    return () => (
      <div
        class={css({
          width: '100%',
          height: '100%',
          background: 'var(--background-color)',
          color: 'var(--foreground-color)',
          overflowY: 'auto',
        })}
      >
        <ToolBar
          class={css(cs.mr_x2)}
          pageWidth={pageWidth.value}
          changePageWidth={handleChangePageWidth}
        />
        <div class={css({ height: 'calc(100% - 50px)' })}>
          <div id="editor" class={css({ position: 'relative', height: '100%', background: 'var(--background-color-emphasis)' })}>
            <Tool hoverTarget={hoverTarget.value} />
            <div class={css(cs.hei_100)} ref={editorRef} onMouseover={handleMouseover} onClick={handleClick}>
              <div
                class={css(cs.flex, cs.fd_c, {
                  width: pageWidth.value,
                  minHeight: '100%',
                  margin: '0 auto',
                  padding: '0 8px',
                })}
              >
                <EditorFreeRender class={css(cs.flex_1)} elements={pageStore.elements || []} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
});
