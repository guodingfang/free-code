import { defineComponent, onMounted, ref } from 'vue';
import type { PropType } from 'vue';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';
import { useDrag } from 'vue3-dnd';
import { useEditorStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import { AssetCard, PanelEmpty } from '@free-code/ui';
import { getPublishedComponentsApi } from '@/api';
import { materializeComposite } from '@/utils/composite';
import type { ComponentAsset } from '@free-code/types';

const metaRowClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  padding: '10px 12px 0',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

const listClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  padding: '10px 12px 16px',
});

const wrapClass = css({ display: 'block', width: '100%' });

/** 单个已发布组件：可拖拽（携带 definition 快照）+ 点击新增 */
const AssetItem = defineComponent({
  name: 'CompositeAssetItem',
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
      <div ref={drag} role="Box" class={wrapClass}>
        <AssetCard
          icon="lucide:component"
          name={props.asset.name}
          hint={disabled ? '内容快照缺失' : '拖入画布或点击添加'}
          disabled={disabled}
          onClick={handleClick}
        />
      </div>
    );
  },
});

/**
 * 已发布组件列表（组件仓库的「组合组件」「业务组件」两个页签共用）。
 * 两个页签的数据源与交互完全一致，只有空状态文案不同，因此收敛成一份实现。
 */
export default defineComponent({
  name: 'CompositeAssetList',
  props: {
    /** 空状态标题，如「暂无已发布的组合组件」 */
    emptyTitle: { type: String, required: true },
    /** 空状态补充说明 */
    emptyHint: { type: String, default: '在画布中选中组件后使用「存为组件」，发布后会出现在这里' },
  },
  setup(props) {
    const list = ref<ComponentAsset[]>([]);
    const loading = ref(false);

    onMounted(async () => {
      loading.value = true;
      try {
        const result = await getPublishedComponentsApi();
        list.value = result.list;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示，面板退回空状态
      } finally {
        loading.value = false;
      }
    });

    return () => (
      <ElScrollbar class={css({ height: '100%' })}>
        {loading.value ? (
          <PanelEmpty icon="lucide:loader-circle" title="加载中…" hint="正在获取已发布的组件" />
        ) : list.value.length === 0 ? (
          <PanelEmpty icon="lucide:component" title={props.emptyTitle} hint={props.emptyHint} />
        ) : (
          <>
            <div class={metaRowClass}>
              <span>已发布 {list.value.length} 个</span>
              <span>拖入画布或点击添加</span>
            </div>
            <div class={listClass}>
              {list.value.map((asset) => (
                <AssetItem key={asset.id} asset={asset} />
              ))}
            </div>
          </>
        )}
      </ElScrollbar>
    );
  },
});
