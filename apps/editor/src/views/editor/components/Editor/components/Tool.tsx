import { defineComponent, PropType, ref, computed, watch, nextTick, CSSProperties } from 'vue';
import { getBoundingClientRect } from '@/utils/editor';
import { confirmDelete } from '@/utils/confirm';
import { useEditorStore } from '@free-code/store';
import { IconButton } from '@free-code/ui';
import { ArrowUp, ArrowDown, Copy, Sparkles, Trash2 } from '@free-code/icons';
import './index.scss';

type ElementRect = { width?: number; height?: number; top?: number; left?: number };

/**
 * overlay 的 style 尺寸必须带 px：getBoundingClientRect 是纯数值，直接赋值会被浏览器丢弃。
 */
const toPixelStyle = (rect: ElementRect): CSSProperties => {
  if (rect.width == null) return {};
  return {
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    top: `${rect.top}px`,
    left: `${rect.left}px`,
  };
};

export default defineComponent({
  props: {
    hoverTarget: {
      type: Object as PropType<HTMLElement | null>,
      default: null,
    },
  },
  setup(props) {
    const editorStore = useEditorStore();

    // 弹框 / 抽屉层是页面级编辑对象（选中它只为让右侧面板显示层设置），
    // 它本身不是组件树节点，上移 / 复制 / 删除这些操作对它都无意义
    const isLayerSelected = computed(() => editorStore.selectedElement?.type === 'Overlay');
    const showSelectedBox = computed(() => Boolean(editorStore.selectedElement) && !isLayerSelected.value);

    const selectedRect = ref<ElementRect>({});
    const hoverRect = ref<ElementRect>({});
    const selectedStyle = computed(() => toPixelStyle(selectedRect.value));
    const hoverStyle = computed(() => toPixelStyle(hoverRect.value));
    const toolBarRef = ref<HTMLElement | null>(null);
    // 工具栏比选中元素宽时改为左对齐（见 index.scss 的 .align-left）
    const alignLeft = ref(false);

    watch(
      () => props.hoverTarget,
      () => {
        hoverRect.value = props.hoverTarget ? (getBoundingClientRect(props.hoverTarget) as ElementRect) : {};
      },
    );

    watch(
      () => [editorStore.selectedElement, editorStore.isUpdateToolbar],
      () => {
        if (isLayerSelected.value) {
          selectedRect.value = {};
          return;
        }
        nextTick(() => {
          const target = document.querySelector(`[data-id=${editorStore.selectedElement?.id}]`);
          const rect = getBoundingClientRect(target) as ElementRect;
          selectedRect.value = rect;
          // 工具栏窄于元素时右对齐（默认），宽于元素时右对齐会向左溢出元素左边界，
          // 因此改为左对齐向右溢出。工具栏内容随选中项变化，故每次一并重测。
          const barWidth = toolBarRef.value?.offsetWidth ?? 0;
          alignLeft.value = barWidth > 0 && barWidth > (rect.width ?? 0);
        });
      },
    );

    return () =>
      // 预览模式只展示页面本身：选中框、悬停框与浮动操作条都不渲染
      editorStore.isPreview ? null : (
        <>
          {/* 定位必须走内联 style：emotion class 与 index.scss 的 .toolbar-box 同权重，
              Vite 注入样式表的先后顺序会让 top/left 被后者覆盖，导致框错位到画布左上角 */}
          <div class={`toolbar-box ${showSelectedBox.value ? ' selected' : ''}`} style={selectedStyle.value}>
            <div
              ref={toolBarRef}
              class={`tool-bar ${alignLeft.value ? 'align-left' : ''} ${(selectedRect.value.top ?? 0) <= 30 ? 'first' : ''}`}
            >
              {editorStore.selectElementMap ? <div class="tool-name">{editorStore.selectElementMap?.name}</div> : null}
              <div class="tool-actions">
                {/* 选中元素后可直接让 AI 改它：打开弹框时会带着这个选中项作为上下文 */}
                <IconButton
                  size={22}
                  tip="AI 助手"
                  placement="top"
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    editorStore.setAiAssistantOpen(true);
                  }}
                >
                  <span class="tool-ai-icon">
                    <Sparkles size={14} />
                  </span>
                </IconButton>
                <IconButton
                  size={22}
                  tip="上移"
                  placement="top"
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    editorStore.moveElement(-1);
                  }}
                >
                  <ArrowUp size={14} />
                </IconButton>
                <IconButton
                  size={22}
                  tip="下移"
                  placement="top"
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    editorStore.moveElement(1);
                  }}
                >
                  <ArrowDown size={14} />
                </IconButton>
                <IconButton
                  size={22}
                  tip="复制"
                  placement="top"
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    editorStore.copyElement();
                  }}
                >
                  <Copy size={14} />
                </IconButton>
                <IconButton
                  size={22}
                  tip="删除"
                  placement="top"
                  onClick={async (event: MouseEvent) => {
                    event.stopPropagation();
                    // 删除前先记下目标：确认弹窗期间的选中变化不应影响这次删除
                    const elementId = editorStore.selectedElement?.id;
                    if (!elementId) return;
                    const elementName = editorStore.selectElementMap?.name || '该组件';
                    const ok = await confirmDelete(`确定删除「${elementName}」吗？删除后可 Ctrl+Z 撤销。`);
                    if (!ok) return;
                    editorStore.removeElement(elementId);
                    editorStore.setSelectedElement(null);
                  }}
                >
                  <Trash2 size={14} />
                </IconButton>
              </div>
            </div>
          </div>
          <div class={`toolbar-box ${props.hoverTarget ? ' hover' : ''}`} style={hoverStyle.value}></div>
        </>
      );
  },
});
