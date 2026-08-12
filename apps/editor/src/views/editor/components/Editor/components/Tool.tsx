import { defineComponent, PropType, ref, watch, nextTick, CSSProperties } from 'vue';
import { css } from '@emotion/css';
import { getBoundingClientRect } from '@/utils/editor';
import { useEditorStore } from '@free-code/store';
import './index.scss';
import { ElSpace, ElTooltip } from 'element-plus';
import { RenderIcon } from '@free-code/icons';
import { ArrowUp, ArrowDown, Copy, Trash2 } from '@free-code/icons';

const Item = ({ tips, icon, handleClick }: { tips: string; icon: any; handleClick: (e: MouseEvent) => void }) => (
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
        });
      },
    );

    return () => (
      <>
        <div class={`toolbar-box ${editorStore.selectedElement ? ' selected' : ''} ${css(selectedStyle.value)}`}>
          <div class={`tool-bar ${(selectedStyle.value?.top as number) <= 30 ? 'first' : ''}`}>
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
