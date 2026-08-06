import { defineComponent, PropType, computed } from 'vue';
import type { VNode } from 'vue';
import type { ComItemType, ComponentSlotDef, IDragTargetItem } from '@free-code/types';
import * as Components from '@free-code/components';
import { usePageStore, useEditorStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { omit, pick } from 'lodash-es';
import EmptySlots from './EmptySlots';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils';

/** 递归可拖放子元素 —— useDrop 在 setup 中调用，避免每次渲染泄漏 DnD 监听器 */
const DropElement = defineComponent({
  props: {
    element: {
      type: Object as PropType<ComItemType>,
      required: true,
    },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const elementMap = computed(() => pageStore.elementsMap[props.element.id]);
    const Component: any = Components[props.element.type as keyof typeof Components];
    const ComponentConfig: any = Components[(props.element.type + 'Config') as keyof typeof Components];

    /** 当前组件支持的插槽列表（包含 default） */
    const supportedSlots = computed((): ComponentSlotDef[] => {
      const defaultSlot: ComponentSlotDef = { name: 'default', label: '内容', required: true };
      return [defaultSlot, ...(ComponentConfig?.slots || [])];
    });

    /** 获取某个插槽的子组件数组 */
    const getSlotElements = (slotName: string): ComItemType[] => {
      if (slotName === 'default') {
        return props.element.elements || [];
      }
      return props.element.slots?.find((s) => s.name === slotName)?.elements || [];
    };

    // ========== 在 setup 中预创建所有 drop refs（稳定引用，避免重复创建） ==========
    const dropRefs: Record<string, any> = {};
    supportedSlots.value.forEach((slotDef) => {
      const [_collect, drop] = useDrop(() => ({
        accept: 'box',
        drop: (item: IDragTargetItem, monitor) => {
          if (monitor.didDrop()) return;
          const {
            config,
            events,
            methods = [],
          }: any = Components[(item.type + 'Config') as keyof typeof Components] || {};
          editorStore.addChildElements({
            type: item.type,
            name: item.name,
            parentId: props.element.id,
            id: item.id,
            config,
            events,
            methods,
            api: {},
            elements: [],
            targetSlot: slotDef.name,
          });
        },
        collect: (monitor) => ({
          isOver: monitor.isOver(),
          canDrop: monitor.canDrop(),
        }),
      }));
      dropRefs[slotDef.name] = drop;
    });

    /** 构建 v-slots 对象 */
    const buildSlots = (): Record<string, () => VNode> => {
      const slotVNodes: Record<string, () => VNode> = {};

      // default 插槽：不包裹额外 div，保持组件原有布局
      const defaultElements = getSlotElements('default');
      slotVNodes['default'] = () => (
        <>
          {defaultElements.length ? (
            defaultElements.map((child) => <DropElement key={child.id} element={child} />)
          ) : (
            <EmptySlots placeholder="拖入组件" />
          )}
        </>
      );

      // 非 default 插槽：有子组件时直接渲染，空时显示 EmptySlots 附带 drop ref
      supportedSlots.value
        .filter((s) => s.name !== 'default')
        .forEach((slotDef) => {
          const slotName = slotDef.name;
          const slotElements = getSlotElements(slotName);

          slotVNodes[slotName] = () => (
            <>
              {slotElements.length ? (
                slotElements.map((child) => <DropElement key={child.id} element={child} />)
              ) : (
                <div class={css(cs.wid_100)} ref={dropRefs[slotName]} data-slot={slotName}>
                  <EmptySlots placeholder={slotDef.placeholder || '拖入组件'} />
                </div>
              )}
            </>
          );
        });

      return slotVNodes;
    };

    return () => (
      <Component
        componentRef={dropRefs['default']}
        {...omit(props.element, ['elements', 'slots'])}
        {...pick(elementMap.value, ['config'])}
        v-slots={buildSlots()}
      />
    );
  },
});

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    return () => props.elements.map((el) => <DropElement key={el.id} element={el} />);
  },
});
