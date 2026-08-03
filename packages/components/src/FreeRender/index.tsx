import { defineComponent, PropType } from 'vue';
import type { ComItemType } from '@free-code/types';
import { usePageStore } from '@free-code/store';
import FreeRender from './FreeRender';

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    const pageStore = usePageStore();
    return () => <FreeRender elements={props.elements} elementsMap={pageStore.elementsMap} />;
  },
});
