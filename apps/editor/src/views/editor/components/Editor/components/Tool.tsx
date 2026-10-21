import { defineComponent, PropType, ref, computed, watch, nextTick, CSSProperties } from 'vue';
import { getBoundingClientRect } from '@/utils/editor';
import { useEditorStore } from '@free-code/store';
import './index.scss';
import { ElSpace, ElTooltip } from 'element-plus';
import { RenderIcon } from '@free-code/icons';
import { ArrowUp, ArrowDown, Copy, Trash2 } from '@free-code/icons';

type ElementRect = { width?: number; height?: number; top?: number; left?: number };

/**
 * 内联 style 的尺寸必须带单位：getBoundingClientRect 返回的是纯数值，
 * Vue 的 runtime-dom 不会自动补 px，把数值直接赋给 style.width/top 会被浏览器当成非法值丢弃，
 * 结果就是 overlay 没有内联样式、被 .toolbar-box 的 top:0;left:0 钉在画布左上角。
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

const Item = ({ tips, icon, handleClick }: { tips: string; icon: any; handleClick: (event: MouseEvent) => void }) => (
  <ElTooltip content={tips}>
    <div class="tool-icon" onClick={handleClick}>
      <RenderIcon icon={icon} size={14} />
    </div>
  </ElTooltip>
);

export default defineComponent({
  props: {
    hoverTarget: {
      type: Object as PropType<HTMLElement | null>,
      default: null,
    },
  },
  setup(props) {
    const editorStore = useEditorStore();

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

    return () => (
      <>
        {/* 定位必须走内联 style：emotion class 与 index.scss 的 .toolbar-box 同权重，
            Vite 注入样式表的先后顺序会让 top/left 被后者覆盖，导致框错位到画布左上角 */}
        <div class={`toolbar-box ${editorStore.selectedElement ? ' selected' : ''}`} style={selectedStyle.value}>
          <div
            ref={toolBarRef}
            class={`tool-bar ${alignLeft.value ? 'align-left' : ''} ${(selectedRect.value.top ?? 0) <= 30 ? 'first' : ''}`}
          >
            {editorStore.selectElementMap ? <div class="tool-name">{editorStore.selectElementMap?.name}</div> : null}
            <ElSpace size={6}>
              <Item
                tips="上移动"
                icon={ArrowUp}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.moveElement(-1);
                }}
              />
              <Item
                tips="下移动"
                icon={ArrowDown}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.moveElement(1);
                }}
              />
              <Item
                tips="复制"
                icon={Copy}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.copyElement();
                }}
              />
              <Item
                tips="删除"
                icon={Trash2}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  if (editorStore.selectedElement?.id) {
                    console.log('---');
                    editorStore.removeElement(editorStore.selectedElement.id);
                    editorStore.setSelectedElement(null);
                  }
                }}
              />
            </ElSpace>
          </div>
        </div>
        <div class={`toolbar-box ${props.hoverTarget ? ' hover' : ''}`} style={hoverStyle.value}></div>
      </>
    );
  },
});
