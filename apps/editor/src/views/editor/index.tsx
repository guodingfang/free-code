import { computed, defineComponent, onMounted } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Splitpanes, Pane } from 'splitpanes';
import { DndProvider } from 'vue3-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import '@/assets/styles/splitpanes.scss';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import Editor from './components/Editor';
import { usePageStore, useComponentStore, useEditorStore } from '@free-code/store';
import { getDemoPageApi, getPageApi } from '@/api';
import { editorSurfaceClass } from './styles/editorUi';

export default defineComponent({
  setup: () => {
    const pageStore = usePageStore();
    const componentStore = useComponentStore();
    const editorStore = useEditorStore();
    const route = useRoute();
    // 左栏展开状态放 store：Header 的统计入口也能把收起的面板重新打开
    const isOpen = computed(() => editorStore.leftPanelOpen);
    const handleToggleOpen = (status: boolean) => {
      if (status === isOpen.value) return;
      editorStore.setLeftPanelOpen(status);
    };
    onMounted(async () => {
      // 并行拉取组件配置（不阻塞页面加载）
      componentStore.fetchConfigs();
      const pageId = route.query.pageId as string | undefined;
      if (pageId) {
        // 管理端跳转编辑：加载该页面工作副本
        try {
          const pageData = await getPageApi(pageId);
          if (pageData) {
            pageStore.setPageData(pageData);
            return;
          }
        } catch {
          // 传输层错误已由 errorMessageResponseInterceptor 提示，这里只管走回落分支
        }
        ElMessage.warning('页面加载失败，使用演示数据');
      }
      // 无 pageId（演示模式）或加载失败：从后端拉演示页面
      try {
        const demo = await getDemoPageApi();
        if (demo) pageStore.setPageData(demo);
      } catch {
        // 演示数据也拿不到就保持空画布：onMounted 里抛穿没有任何人接，等于静默白屏
      }
    });
    return () => (
      <div class={editorSurfaceClass}>
        <DndProvider backend={HTML5Backend}>
          <Splitpanes class={css(cs.flex)}>
            <Pane
              size="16"
              minSize="16"
              maxSize="40"
              class={css({
                width: isOpen.value ? '20%' : '55px !important',
                minWidth: isOpen.value ? '310px !important' : '55px !important',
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
