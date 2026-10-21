import { defineComponent, onMounted, ref } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { useDrag } from 'vue3-dnd';
import { useEditorStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import { RenderIcon } from '@free-code/icons';
import { getPublishedComponentsApi } from '@/api';
import { materializeComposite } from '@/utils/composite';
import type { ComponentAsset } from '@free-code/types';

const itemBtn = css(cs.w_x24, cs.flex, cs.gap_x1);
const empty = css({ fontSize: '12px', color: '#c0c4cc', padding: '24px 0', textAlign: 'center' });

/** 单个组合组件条目：可拖拽（携带 definition 快照）+ 点击新增 */
const CompositeItem = defineComponent({
  name: 'CompositeItem',
  props: {
    asset: { type: Object as PropType<ComponentAsset>, required: true },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const elId = ref(createId('Composite'));
    const disabled = !props.asset.content;

    const [, drag] = useDrag(() => ({
      type: 'box',
      item: () => ({
        id: elId.value,
        name: props.asset.name,
        type: 'Composite',
        definition: props.asset.content,
      }),
      canDrag: () => !disabled,
      end: () => {
        elId.value = createId('Composite');
      },
      collect: (monitor) => ({
        isDragging: monitor.isDragging(),
      }),
    }));

    const handleClick = () => {
      const content = props.asset.content;
      if (!content) return;
      const { tree, component } = materializeComposite(content, props.asset.name);
      editorStore.addSubTree({
        parentId: editorStore.selectedElement?.id,
        targetSlot: 'default',
        tree,
        component,
      });
    };

    return () => (
      <div ref={drag} role="Box" onClick={handleClick}>
        <ElButton class={itemBtn} disabled={disabled}>
          <RenderIcon icon="lucide:component" size={14} />
          <span>{props.asset.name}</span>
        </ElButton>
      </div>
    );
  },
});

/** 自定义组件面板：已发布（published）的组合组件列表，拖入或点击添加到页面 */
export default defineComponent({
  name: 'CustomElement',
  setup() {
    const list = ref<ComponentAsset[]>([]);
    const loading = ref(false);

    onMounted(async () => {
      loading.value = true;
      try {
        const result = await getPublishedComponentsApi();
        list.value = result.list;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示，面板退回「暂无已发布的组合组件」
      } finally {
        loading.value = false;
      }
    });

    return () => (
      <ElScrollbar class={css(cs.hei_100, cs.pl_x2, cs.pr_x2)}>
        <div class={css(cs.pa_x3, cs.fd_c, cs.gap_x2)}>
          {loading.value ? (
            <div class={empty}>加载中…</div>
          ) : list.value.length === 0 ? (
            <div class={empty}>暂无已发布的组合组件</div>
          ) : (
            list.value.map((asset) => <CompositeItem key={asset.id} asset={asset} />)
          )}
        </div>
      </ElScrollbar>
    );
  },
});
