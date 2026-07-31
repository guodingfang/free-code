import { defineComponent, h, PropType, ref, watch, nextTick, CSSProperties } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { getBoundingClientRect } from '@/utils/editor';
import { useEditorStore } from '@free-code/store';
import './index.scss';
import { ElIcon, ElSpace, ElTooltip } from 'element-plus';
import { Bottom, Delete, DocumentCopy, Top } from '@element-plus/icons-vue';

const Item = ({ tips, icon, handleClick }: { tips: string; icon: any; handleClick: (e: MouseEvent) => void }) => (
  <ElTooltip content={tips}>
    <div class={css(cs.cur_p)} onClick={handleClick}>
      <ElIcon>{h(icon)}</ElIcon>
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
          <div
            class={`tool-bar ${(selectedStyle.value?.top as number) <= 30 ? 'first' : ''} ${css(cs.h_x6, cs.flex, cs.ai_c, cs.pl_x2, cs.pr_x2)}`}
          >
            {editorStore.selectElementMap ? (
              <div class={css(cs.mr_x2, cs.ws_nw)}>{editorStore.selectElementMap?.name}</div>
            ) : null}
            <ElSpace size={10}>
              <Item
                tips="上移动"
                icon={Top}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.moveElement(-1);
                }}
              />
              <Item
                tips="下移动"
                icon={Bottom}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.moveElement(1);
                }}
              />
              <Item
                tips="复制"
                icon={DocumentCopy}
                handleClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  editorStore.copyElement();
                }}
              />
              <Item
                tips="删除"
                icon={Delete}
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
