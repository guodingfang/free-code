import { defineComponent, ref, computed, nextTick, onMounted, onBeforeUnmount, watch, PropType } from 'vue';
import EditorFreeRender from '@/components/EditorFreeRender';
import OverlayHost from '@free-code/renderer/overlay-host';
import { Tool, ToolBar } from './components';
import { debounce } from 'lodash-es';
import { useEditorStore, usePageStore } from '@free-code/store';
import { darkTokens, lightTokens, ThemeProvider, useTheme } from '@free-code/ui';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import { useCanvasViewport } from '@/composables/useCanvasViewport';
import { cn } from '@/utils/cn';

/** 画布外点阵的基准间距（布局像素）；缩放时按 zoom 等比放大，跟随画布一起动 */
const CANVAS_GRID_SIZE = 20;

export default defineComponent({
  props: {
    /** 画布宽度由视图层持有：全屏切换会重建布局，宽度不能跟着组件一起重置 */
    pageWidth: { type: Number, default: 1200 },
    changePageWidth: { type: Function as PropType<(width?: number) => void>, default: null },
    isFullscreen: { type: Boolean, default: false },
    onToggleFullscreen: { type: Function as PropType<() => void>, default: null },
  },
  setup(props) {
    const editorRef = ref();
    const hoverTarget = ref<HTMLElement | null>(null);
    // 画布视口：缩放/平移只改 transform，画布仍是布局坐标（见 composable 注释）
    const viewport = useCanvasViewport(() => props.pageWidth);

    const editorStore = useEditorStore();
    const pageStore = usePageStore();
    const { isDark } = useTheme();
    // 画布内的样式集目录与生效 id（页面三态 + 元素级）
    const { styleSets, canvasStyleSetIds } = useStyleSetCatalog();

    const canUndo = computed(() => editorStore._historyPast.length > 0);
    const canRedo = computed(() => editorStore._historyFuture.length > 0);

    // 历史操作列表：past(历史) + 当前位置 + future(重做)
    const historyList = computed(() => {
      const list: { label: string; active: boolean; future: boolean }[] = [];
      editorStore._historyPast.forEach((item) => {
        list.push({ label: item.label, active: false, future: false });
      });
      if (list.length > 0) {
        list[list.length - 1].active = true;
      }
      editorStore._historyFuture.forEach((item) => {
        list.push({ label: item.label, active: false, future: true });
      });
      return list;
    });

    const handleJumpToHistory = (index: number) => {
      editorStore.jumpToHistory(index);
    };

    // AI 应用 / 撤销 / 重做会整体换掉 DOM：旧的 hover 节点已脱离文档，
    // 不清掉会在画布上残留一个空高亮框
    watch(
      () => editorStore.schemaRevision,
      () => {
        hoverTarget.value = null;
      },
      { flush: 'post' },
    );

    // 大纲点节点 → 把该组件平移到视口中央。定位必须走 pan：
    // 舞台是 overflow-hidden，scrollIntoView 会把画布从平移模型里滚出去（表现为滚不到底）。
    watch(
      () => editorStore.revealRequest?.revision,
      () => {
        const elementId = editorStore.revealRequest?.elementId;
        if (!elementId) return;
        nextTick(() => viewport.revealElement(elementId));
      },
      { flush: 'post' },
    );

    const handleKeydown = (event: KeyboardEvent) => {
      // 自检期间画布正在重放，撤销 / 重做会改结构，直接禁用
      if (editorStore.runtimeSelfCheckRunning) return;
      if (!event.ctrlKey && !event.metaKey) return;
      if (event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        editorStore.undo();
      }
      if (event.key === 'z' && event.shiftKey) {
        event.preventDefault();
        editorStore.redo();
      }
      // Ctrl/⌘ + 0：缩放复位到 100% 并居中
      if (event.key === '0') {
        event.preventDefault();
        viewport.resetZoom();
      }
    };

    onMounted(() => {
      document.addEventListener('keydown', handleKeydown);
    });

    onBeforeUnmount(() => {
      document.removeEventListener('keydown', handleKeydown);
    });

    const handleMouseover = debounce((event: MouseEvent) => {
      if (editorStore.isPreview) return;
      // 拖动画布时不要顺手改悬停高亮
      if (viewport.isPanning.value) return;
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
      // 预览模式下页面交互归组件本身，不再切换选中
      if (editorStore.isPreview) return;
      // 拖动平移画布松手时浏览器补的 click，不当作选中/取消选中
      if (viewport.consumeSuppressedClick()) return;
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
        // 弹框层是独立编辑对象：点画布空白回到该层设置，而不是主页面
        editorStore.setSelectedElement(
          pageStore.activeLayerId ? { id: pageStore.activeLayerId, type: 'Overlay' } : null,
        );
      }
    };

    const handleUndo = () => editorStore.undo();
    const handleRedo = () => editorStore.redo();

    return () => (
      <div class="relative w-full h-full flex flex-col bg-background text-foreground">
        <ToolBar
          class="mr-2"
          pageWidth={props.pageWidth}
          changePageWidth={props.changePageWidth}
          undo={handleUndo}
          redo={handleRedo}
          canUndo={canUndo.value}
          canRedo={canRedo.value}
          historyList={historyList.value}
          jumpToHistory={handleJumpToHistory}
          zoom={viewport.zoom.value}
          canZoomIn={viewport.canZoomIn.value}
          canZoomOut={viewport.canZoomOut.value}
          onZoomIn={viewport.zoomIn}
          onZoomOut={viewport.zoomOut}
          onResetZoom={viewport.resetZoom}
          onFitWidth={viewport.fitWidth}
          isFullscreen={props.isFullscreen}
          onToggleFullscreen={props.onToggleFullscreen}
        />
        {/* 画布舞台：定尺寸 + overflow-hidden，缩放/平移由内层 transform 承担。
            背景点阵跟随画布：间距乘 zoom、原点对齐 pan，视觉上和画布是同一张「纸」 */}
        <div
          ref={viewport.stageRef}
          data-canvas-stage=""
          class={cn(
            'relative flex-1 min-h-0 overflow-hidden bg-background',
            viewport.isPointerPressed.value ? 'select-none' : '',
            viewport.isPanning.value ? 'cursor-grabbing' : viewport.isSpaceHeld.value ? 'cursor-grab' : '',
          )}
          style={{
            backgroundImage: 'radial-gradient(circle, var(--border-color-strong) 1px, transparent 1px)',
            backgroundSize: `${CANVAS_GRID_SIZE * viewport.zoom.value}px ${CANVAS_GRID_SIZE * viewport.zoom.value}px`,
            backgroundPosition: `${viewport.panX.value}px ${viewport.panY.value}px`,
          }}
          onPointerdown={viewport.handlePointerDown}
          onPointermove={viewport.handlePointerMove}
          onPointerup={viewport.handlePointerUp}
          onPointercancel={viewport.handlePointerCancel}
        >
          <div
            class="absolute left-0 top-0 origin-top-left"
            style={{
              transform: `translate(${viewport.panX.value}px, ${viewport.panY.value}px) scale(${viewport.zoom.value})`,
            }}
          >
            {/* 内联宽度必须带单位：Vue 不会给数值补 px，纯数字会被浏览器当成非法值丢弃，
                画布就退回 fit-content，表现为「画布宽度设置了没生效」 */}
            <div
              id="editor"
              ref={viewport.canvasRef}
              class={cn('relative bg-background-emphasis', editorStore.isPreview && 'is-preview')}
              style={{ width: `${props.pageWidth}px` }}
            >
              <Tool hoverTarget={hoverTarget.value} />
              <div
                class="h-full w-full box-border p-2"
                ref={editorRef}
                onMouseover={handleMouseover}
                onClick={handleClick}
              >
                <ThemeProvider
                  mode={isDark.value ? 'dark' : 'light'}
                  tokens={isDark.value ? darkTokens : lightTokens}
                  styleSets={styleSets.value}
                  styleSetIds={canvasStyleSetIds.value}
                >
                  <div class="flex flex-col w-full min-h-full mx-auto" style={pageStore.config.style}>
                    {/* EditorFreeRender 多根渲染，class 会被 Vue 丢弃；要撑满请包一层单根 div */}
                    <EditorFreeRender
                      key={editorStore.runtimeSelfCheckRevision}
                      elements={(editorStore.isPreview ? pageStore.mainElements : pageStore.elements) || []}
                    />
                  </div>
                  {editorStore.isPreview ? <OverlayHost overlays={pageStore.overlays} /> : null}
                </ThemeProvider>
              </div>
            </div>
          </div>
        </div>
        {/* 自检期间挡住画布交互：拖拽 / 点击会在重放中途改结构，报告就不可信了 */}
        {editorStore.runtimeSelfCheckRunning ? (
          <div class="absolute inset-0 z-30 flex flex-col items-center justify-center gap-1.5 bg-background/80 select-none">
            <span class="text-[13px] font-medium text-foreground-emphasis">运行时自检中…</span>
            <span class="text-[12px] text-foreground-secondary">
              {editorStore.runtimeSelfCheckProgress.total
                ? editorStore.runtimeSelfCheckProgress.phase === 'event'
                  ? `已演练 ${editorStore.runtimeSelfCheckProgress.finished}/${editorStore.runtimeSelfCheckProgress.total} 个事件`
                  : `已重放 ${editorStore.runtimeSelfCheckProgress.finished}/${editorStore.runtimeSelfCheckProgress.total} 个数据源`
                : '正在重新挂载画布…'}
            </span>
          </div>
        ) : null}
      </div>
    );
  },
});
