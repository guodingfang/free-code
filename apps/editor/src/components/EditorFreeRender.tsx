import { defineComponent, PropType, computed } from 'vue';
import type { ComItemType, IDragTargetItem } from '@free-code/types';
import * as Components from '@free-code/components';
import { usePageStore, useEditorStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { omit, pick } from 'lodash-es';
import EmptySlots from './EmptySlots';

/** 递归可拖放子元素 —— useDrop 在 setup 中掉用，避免每次渲染泄漏 DnD 监听器 */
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

    const [_collect, drop] = useDrop(() => ({
      accept: 'box',
      drop: (item: IDragTargetItem, monitor) => {
        const {
          config,
          events,
          methods = [],
        }: any = Components[(item.type + 'Config') as keyof typeof Components] || {};
        if (monitor.didDrop()) return;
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
        });
      },
      collect: (monitor) => ({
        isOver: monitor.isOver(),
        canDrop: monitor.canDrop(),
      }),
    }));

    return () => (
      <Component
        componentRef={drop}
        {...omit(props.element, ['elements'])}
        {...pick(elementMap.value, ['config'])}
        v-slots={{
          default: () =>
            props.element.elements?.length ? (
              props.element.elements.map((child) => <DropElement key={child.id} element={child} />)
            ) : (
              <EmptySlots />
            ),
        }}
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
