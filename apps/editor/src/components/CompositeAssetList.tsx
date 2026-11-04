import { defineComponent, onMounted, ref } from 'vue';
import type { PropType } from 'vue';
import { ElScrollbar } from 'element-plus';
import { useDrag } from 'vue3-dnd';
import { useEditorStore, useComponentStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import { AssetCard, MessageWarning, PanelEmpty } from '@free-code/ui';
import { materializeComposite } from '@/utils/composite';
import { usePublishedComponents } from '@/composables/usePublishedComponents';
import type { ComponentVO } from '@free-code/types';

const metaRowClass =
  'flex items-center justify-between gap-2 px-3 pt-2.5 text-[12px] leading-4 text-foreground-secondary';

const listClass = 'flex flex-col gap-2 pt-2.5 px-3 pb-4';

const wrapClass = 'block w-full';

/** 单个已发布组件：可拖拽（携带 definition 快照）+ 点击新增 */
const AssetItem = defineComponent({
  name: 'CompositeAssetItem',
  props: {
    asset: { type: Object as PropType<ComponentVO>, required: true },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const componentStore = useComponentStore();
    const elId = ref(createId('Composite'));
    const disabled = !props.asset.content;

    const [, drag] = useDrag(() => ({
      type: 'box',
      item: () => ({
        id: elId.value,
        name: props.asset.name,
        // 子组件限制按资产 code 判定：type 统一是 'Composite'，拿它比对会把所有组合组件当成同一个
        code: props.asset.code,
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
      const selected = editorStore.selectedElement;
      // 点击添加与拖拽共用同一套 childTypes 限制，按资产 code 判定
      if (selected?.type && !componentStore.isChildAllowed(selected.type, props.asset.code)) {
        MessageWarning(`「${props.asset.name}」不允许添加到「${selected.type}」中`);
        return;
      }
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
          icon={props.asset.icon || 'lucide:component'}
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
 * 已发布的组合组件列表（content 快照 → 拖入时整体重映射 ID）。
 * 业务组件走 schema、按 code 拖入，见 BusinessElement。
 */
export default defineComponent({
  name: 'CompositeAssetList',
  props: {
    /** 空状态标题，如「暂无已发布的组合组件」 */
    emptyTitle: { type: String, required: true },
    emptyHint: { type: String, default: '在画布中选中组件后使用「存为组件」，发布后会出现在这里' },
  },
  setup(props) {
    // 两个页签共享同一份列表与在途请求（见 composables/usePublishedComponents）
    const { list, loading, load } = usePublishedComponents('composite');

    onMounted(() => {
      // 传输层错误已由 errorMessageResponseInterceptor 提示，面板退回空状态
      void load().catch(() => undefined);
    });

    return () => (
      <ElScrollbar class="h-full">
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
