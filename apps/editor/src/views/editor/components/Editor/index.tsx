import { defineComponent, ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useFullscreen } from '@vueuse/core';
import EditorFreeRender from '@/components/EditorFreeRender';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { Tool, ToolBar } from './components';
import { debounce } from 'lodash-es';
import { useEditorStore, usePageStore } from '@free-code/store';
import { darkTokens, lightTokens, ThemeProvider, useTheme } from '@free-code/ui';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';

export default defineComponent({
  setup() {
    const editorRef = ref();
    const hoverTarget = ref<HTMLElement | null>(null);
    const fullscreenTarget = ref();
    const { isFullscreen, toggle: toggleFullscreen } = useFullscreen(fullscreenTarget);
    const pageWidth = ref<number>(1200);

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

    const handleChangePageWidth = (width: number) => {
      pageWidth.value = width;
    };

    const handleUndo = () => editorStore.undo();
    const handleRedo = () => editorStore.redo();

    return () => (
      <div
        ref={fullscreenTarget}
        class={css(cs.wid_100, cs.hei_100, cs.flex, cs.fd_c, {
          background: 'var(--background-color)',
          color: 'var(--foreground-color)',
        })}
      >
        <ToolBar
          class={css(cs.mr_x2)}
          pageWidth={pageWidth.value}
          changePageWidth={handleChangePageWidth}
          undo={handleUndo}
          redo={handleRedo}
          canUndo={canUndo.value}
          canRedo={canRedo.value}
          historyList={historyList.value}
          jumpToHistory={handleJumpToHistory}
          isFullscreen={isFullscreen.value}
          onToggleFullscreen={toggleFullscreen}
        />
        <div class={css(cs.flex, cs.fd_c, cs.ai_c, { flex: 1, minHeight: 0, overflowY: 'auto' })}>
          <div
            id="editor"
            class={css({
              position: 'relative',
              width: pageWidth.value,
              background: 'var(--background-color-emphasis)',
            })}
          >
            <Tool hoverTarget={hoverTarget.value} />
            <div
              class={css(cs.hei_100, cs.wid_100, cs.bs_bb, {
                padding: '8px 8px 8px 8px',
              })}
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
                <div
                  class={css(cs.flex, cs.fd_c, {
                    width: '100%',
                    minHeight: '100%',
                    margin: '0 auto',
                  })}
                  style={pageStore.config.style}
                >
                  <EditorFreeRender class={css(cs.flex_1)} elements={pageStore.elements || []} />
                </div>
              </ThemeProvider>
            </div>
          </div>
        </div>
      </div>
    );
  },
});
