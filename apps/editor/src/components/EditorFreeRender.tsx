import { defineComponent, PropType } from 'vue';
import type { ComItemType, IDragTargetItem } from '@free-code/types';
import * as Components from '@free-code/components';
import { usePageStore, useEditorStore } from '@free-code/store';
import { useDrop } from 'vue3-dnd';
import { omit, pick } from 'lodash';
import EmptySlots from './EmptySlots';

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();

    const RenderElement = (elements: ComItemType[]) => {
      return elements.map((element) => {
        const Component: any = Components[element.type as keyof typeof Components];
        const elementMap = pageStore.elementsMap[element.id];

        const [_collect, drop] = useDrop(() => ({
          accept: 'box',
          drop: (item: IDragTargetItem, monitor) => {
            const { config, events, methods = [] }: any =
              Components[(item.type + 'Config') as keyof typeof Components] || {};
            if (monitor.didDrop()) return;
            editorStore.addChildElements({
              type: item.type,
              name: item.name,
              parentId: element.id,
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

        return (
          <Component
            componentRef={drop}
            {...omit(element, ['elements'])}
            {...pick(elementMap, ['config'])}
            v-slots={{
              default: () =>
                element?.elements?.length ? RenderElement(element.elements || []) : <EmptySlots />,
            }}
          />
        );
      });
    };
    return () => RenderElement(props.elements);
  },
});
