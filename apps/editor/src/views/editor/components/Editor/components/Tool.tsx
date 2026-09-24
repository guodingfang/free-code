import { defineComponent, PropType, ref, watch, nextTick, CSSProperties } from 'vue';
import { css } from '@emotion/css';
import { getBoundingClientRect } from '@/utils/editor';
import { useEditorStore } from '@free-code/store';
import './index.scss';
import { ElSpace, ElTooltip } from 'element-plus';
import { RenderIcon } from '@free-code/icons';
import { ArrowUp, ArrowDown, Copy, Trash2 } from '@free-code/icons';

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

    const selectedStyle = ref<CSSProperties>({});
    const hoverStyle = ref<CSSProperties>({});
    const toolBarRef = ref<HTMLElement | null>(null);
    // 工具栏比选中元素宽时改为左对齐（见 index.scss 的 .align-left）
    const alignLeft = ref(false);

    watch(
      () => props.hoverTarget,
      () => {
        if (props.hoverTarget) {
          const style = getBoundingClientRect(props.hoverTarget);
          hoverStyle.value = style;
        }
      },
    );

    watch(
      () => [editorStore.selectedElement, editorStore.isUpdateToolbar],
      () => {
        nextTick(() => {
          const target = document.querySelector(`[data-id=${editorStore.selectedElement?.id}]`);
          const style = getBoundingClientRect(target);
          selectedStyle.value = style;
          // 工具栏窄于元素时右对齐（默认），宽于元素时右对齐会向左溢出元素左边界，
          // 因此改为左对齐向右溢出。工具栏内容随选中项变化，故每次一并重测。
          const barWidth = toolBarRef.value?.offsetWidth ?? 0;
          alignLeft.value = barWidth > 0 && barWidth > (style.width as number);
        });
      },
    );

    return () => (
      <>
        <div class={`toolbar-box ${editorStore.selectedElement ? ' selected' : ''} ${css(selectedStyle.value)}`}>
          <div
            ref={toolBarRef}
            class={`tool-bar ${alignLeft.value ? 'align-left' : ''} ${(selectedStyle.value?.top as number) <= 30 ? 'first' : ''}`}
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
        <div class={`toolbar-box ${props.hoverTarget ? ' hover' : ''} ${css(hoverStyle.value)}`}></div>
      </>
    );
  },
});
