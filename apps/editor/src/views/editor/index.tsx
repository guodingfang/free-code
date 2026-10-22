import { computed, defineComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Splitpanes, Pane } from 'splitpanes';
import { DndProvider } from 'vue3-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useFullscreen } from '@vueuse/core';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import '@/assets/styles/splitpanes.scss';
import LeftPanel from './components/LeftPanel';
import RightPanel from './components/RightPanel';
import FullscreenPanels from './components/FullscreenPanels';
import Editor from './components/Editor';
import { usePageStore, useComponentStore, useEditorStore } from '@free-code/store';
import { getDemoPageApi, getPageApi } from '@/api';
import { cn } from '@/utils/cn';
import { editorSurfaceClass } from './styles/editorUi';

export default defineComponent({
  setup: () => {
    const pageStore = usePageStore();
    const componentStore = useComponentStore();
    const editorStore = useEditorStore();
    const route = useRoute();
    // 全屏作用在 <html> 上而不是编辑器根节点：Element Plus 的下拉/日期/颜色/弹框都
    // teleport 到 body，只有让整个文档进入全屏，面板里的这些浮层才在全屏元素内可见
    const { isFullscreen, toggle: toggleFullscreen, exit: exitFullscreen } = useFullscreen();
    // 顶栏在结构上不属于编辑器视图，靠 html 上的类名藏掉（规则见 FullscreenDock/index.scss）
    watch(isFullscreen, (value) => document.documentElement.classList.toggle('editor-fullscreen', value), {
      immediate: true,
    });
    onBeforeUnmount(() => {
      document.documentElement.classList.remove('editor-fullscreen');
      if (isFullscreen.value) void exitFullscreen();
    });
    // 画布宽度放在视图层：全屏切换会重建三栏布局，状态不能跟着 Editor 一起重置
    const pageWidth = ref<number>(1200);
    const handleChangePageWidth = (width?: number) => {
      // ElInputNumber 清空时给的是 undefined，直接写进 pageWidth 会让画布宽度变成非法值
      if (typeof width !== 'number' || !Number.isFinite(width)) return;
      pageWidth.value = width;
    };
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
    const renderEditor = () => (
      <Editor
        pageWidth={pageWidth.value}
        changePageWidth={handleChangePageWidth}
        isFullscreen={isFullscreen.value}
        onToggleFullscreen={toggleFullscreen}
      />
    );

    return () => (
      <div class={cn(editorSurfaceClass, 'relative w-full h-full')}>
        <DndProvider backend={HTML5Backend}>
          {/* 全屏：三栏收起成画布，左右面板各自收进一个悬浮坞，点球打开 */}
          {isFullscreen.value ? (
            <div class="relative flex w-full h-full flex-col overflow-hidden">
              {renderEditor()}
              {/* 面板内容与坞的接线都在 FullscreenPanels，这里只管全屏布局 */}
              <FullscreenPanels />
            </div>
          ) : (
            <Splitpanes class="flex">
              <Pane size="18" minSize="16" maxSize="40" class={cn(isOpen.value ? 'min-w-77.5!' : 'w-10! min-w-10!')}>
                <LeftPanel class="w-full h-full" onToggleOpen={handleToggleOpen} isOpen={isOpen.value} />
              </Pane>
              <Pane class="flex-1">{renderEditor()}</Pane>
              <Pane size="18" minSize="16" maxSize="40">
                <RightPanel class="w-full h-full" />
              </Pane>
            </Splitpanes>
          )}
        </DndProvider>
      </div>
    );
  },
});
