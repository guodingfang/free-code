import { defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Splitpanes, Pane } from 'splitpanes';
import { DndProvider } from 'vue3-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import '@/assets/styles/splitpanes.scss';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import Editor from './components/Editor';
import { usePageStore } from '@free-code/store';
import { pageData } from '@free-code/mock';

export default defineComponent({
  setup: () => {
    const pageStore = usePageStore();
    const isOpen = ref(true);
    const handleToggleOpen = (status: boolean) => {
      if (status === isOpen.value) return;
      isOpen.value = status;
    };
    onMounted(() => {
      pageStore.setPageData(pageData);
    });
    return () => (
      <div>
        <DndProvider backend={HTML5Backend}>
          <Splitpanes class={css(cs.flex)}>
            <Pane
              size="16"
              minSize="16"
              maxSize="40"
              class={css({
                width: isOpen.value ? '20%' : '55px !important',
                minWidth: isOpen.value ? '300px !important' : '55px !important',
              })}
            >
              <LeftPanel class={css(cs.wid_100, cs.hei_100)} onToggleOpen={handleToggleOpen} isOpen={isOpen.value} />
            </Pane>
            <Pane class={css(cs.flex_1)}>
              <Editor />
            </Pane>
            <Pane size="17" minSize="17" maxSize="40">
              <RightPanel class={css(cs.wid_100, cs.hei_100)} />
            </Pane>
          </Splitpanes>
        </DndProvider>
      </div>
    );
  },
});
