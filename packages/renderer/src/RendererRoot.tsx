import { defineComponent, PropType } from 'vue';
import type { ComItemType, ComponentType } from '@free-code/types';
import { FreeRender } from '@free-code/components';

export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentType>>, default: () => ({}) },
  },
  setup(props) {
    return () => <FreeRender elements={props.elements} elementsMap={props.elementsMap} />;
  },
});
