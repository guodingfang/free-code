import { defineComponent, ref, computed, onMounted, onBeforeUnmount, PropType } from 'vue';
import EditorFreeRender from '@/components/EditorFreeRender';
import { Tool, ToolBar } from './components';
import { debounce } from 'lodash-es';
import { useEditorStore, usePageStore } from '@free-code/store';
import { darkTokens, lightTokens, ThemeProvider, useTheme } from '@free-code/ui';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';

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
      // 当前位置
      if (list.length > 0) {
        list[list.length - 1].active = true;
      }
      // future（重做栈）
      editorStore._historyFuture.forEach((item) => {
        list.push({ label: item.label, active: false, future: true });
      });
      return list;
    });

    const handleJumpToHistory = (index: number) => {
      editorStore.jumpToHistory(index);
    };

    // 键盘快捷键
    const handleKeydown = (event: KeyboardEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      if (event.key === 'z' && !event.shiftKey) {
        event.preventDefault();
        editorStore.undo();
      }
      if (event.key === 'z' && event.shiftKey) {
        event.preventDefault();
        editorStore.redo();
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

    const handleUndo = () => editorStore.undo();
    const handleRedo = () => editorStore.redo();

    return () => (
      <div class="w-full h-full flex flex-col bg-background text-foreground">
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
          isFullscreen={props.isFullscreen}
          onToggleFullscreen={props.onToggleFullscreen}
        />
        <div class="flex flex-col items-center flex-1 min-h-0 overflow-y-auto">
          {/* 内联宽度必须带单位：Vue 不会给数值补 px，纯数字会被浏览器当成非法值丢弃，
              画布就退回 fit-content，表现为「画布宽度设置了没生效」 */}
          <div id="editor" class="relative bg-background-emphasis" style={{ width: `${props.pageWidth}px` }}>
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
                  <EditorFreeRender class="flex-1" elements={pageStore.elements || []} />
                </div>
              </ThemeProvider>
            </div>
          </div>
        </div>
      </div>
    );
  },
});
