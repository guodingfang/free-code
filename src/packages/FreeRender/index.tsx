import { defineComponent, PropType } from 'vue';
import * as Components from '@/packages';
import { ComItemType } from '@/packages/types/index';

export default defineComponent({
  props: {
    elements: {
      type: Array as PropType<ComItemType[]>,
      default: () => [],
    },
  },
  setup(props) {
    return () => (
      <>
        {props.elements.map((element) => {
          const Component: any = Components[element.type as keyof typeof Components];
          return <Component />;
        })}
      </>
    );
  },
});
