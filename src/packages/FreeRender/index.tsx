import { defineComponent, PropType } from 'vue';
import type { ComItemType } from '@/packages/types';
import Render from './Render';

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    return () => Render(props.elements);
  },
});
