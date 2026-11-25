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
import { useEditorStore } from '@free-code/store';
import { dismissAppLoading } from '@free-code/utils';
import { bootstrapEditor } from '@/composables/editorBootstrap';
import { bootstrapCompositeEditor, isCompositeEditing } from '@/composables/compositeEditing';
import { bootstrapTemplateEditor, isTemplateEditing } from '@/composables/templateEditing';
import { isPageDirty } from '@/composables/pageDirty';
import { cn } from '@/utils/cn';
import { editorSurfaceClass } from './styles/editorUi';

export default defineComponent({
  setup: () => {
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
    // 组合组件内容只存在内存里，没有页面那样的工作副本兜底：关标签前必须拦一次
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if ((!isCompositeEditing() && !isTemplateEditing()) || !isPageDirty()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload));
    onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload));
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
    // 数据由 main.ts 提前发起；这里只负责把结果写进 store，并控制画布骨架
    const bootstrapping = ref(true);
    onMounted(() => {
      // 先收整页 loading，画布用局部骨架兜住空窗；数据请求在入口已并行开始
      dismissAppLoading();
      // compositeId = 编辑组合组件内容；templateId = 编辑页面模板；
      // 两者都是「画布载入资产、保存写回资产」，只有普通页面走工作副本
      const compositeId = route.query.compositeId as string | undefined;
      const templateId = route.query.templateId as string | undefined;
      const pageId = route.query.pageId as string | undefined;
      const boot = compositeId
        ? bootstrapCompositeEditor(compositeId).then((component) => {
            if (!component) ElMessage.warning('组合组件加载失败');
          })
        : templateId
          ? bootstrapTemplateEditor(templateId).then((template) => {
              if (!template) ElMessage.warning('模板加载失败');
            })
          : bootstrapEditor(pageId).then((payload) => {
              // 指定了 pageId 却拿不到工作副本（回落演示数据或连演示数据都没有）时才提示
              if (pageId && (!payload || payload.source === 'demo')) {
                ElMessage.warning('页面加载失败，使用演示数据');
              }
            });
      boot.finally(() => {
        bootstrapping.value = false;
      });
    });
    const renderEditor = () => (
      <div class="relative w-full h-full">
        <Editor
          pageWidth={pageWidth.value}
          changePageWidth={handleChangePageWidth}
          isFullscreen={isFullscreen.value}
          onToggleFullscreen={toggleFullscreen}
        />
        {bootstrapping.value ? (
          <div class="absolute inset-0 z-10 flex items-center justify-center bg-background-emphasis text-[13px] text-foreground-secondary">
            页面加载中…
          </div>
        ) : null}
      </div>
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
                {/* 面板与画布同为表面色，靠这条例边框把分界画出来；box-border 防止 1px 边框把面板撑出 Pane */}
                <LeftPanel
                  class="w-full h-full box-border border-r border-border"
                  onToggleOpen={handleToggleOpen}
                  isOpen={isOpen.value}
                />
              </Pane>
              <Pane class="flex-1">{renderEditor()}</Pane>
              {/* 属性面板改成行内标签后需要更宽的控件区，右栏默认比左栏宽 2% */}
              <Pane size="20" minSize="18" maxSize="40">
                <RightPanel class="w-full h-full box-border border-l border-border" />
              </Pane>
            </Splitpanes>
          )}
        </DndProvider>
      </div>
    );
  },
});
