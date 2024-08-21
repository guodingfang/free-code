import { defineComponent, onMounted, ref } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@/utils/style';
import { Splitpanes, Pane } from 'splitpanes';
import '@/assets/styles/splitpanes.scss';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import Editor from './components/Editor';
import { useEditorStore } from '@/store/modules/editor';
import pageData from '@/mock/pageData';

export default defineComponent({
  setup: () => {
    const editorStore = useEditorStore();
    const isOpen = ref(true);
    const handleToggleOpen = (status: boolean) => {
      if (status === isOpen.value) return;
      isOpen.value = status;
    };
    onMounted(() => {
      editorStore.setPageData(pageData);
    });
    return () => (
      <Splitpanes class={css(cs.flex)}>
        <Pane size="20" minSize="20" maxSize="50" class={css({ width: isOpen.value ? '20%' : '55px !important' })}>
          <LeftPanel class={css(cs.wid_100, cs.hei_100)} onToggleOpen={handleToggleOpen} isOpen={isOpen.value} />
        </Pane>
        <Pane class={css(cs.flex_1)}>
          <Editor />
        </Pane>
        <Pane size="20" minSize="20" maxSize="50">
          <RightPanel class={css(cs.wid_100, cs.hei_100)} />
        </Pane>
      </Splitpanes>
    );
  },
});
