import { defineComponent } from 'vue';
// import type { ComponentType } from '@free-code/types';
export default defineComponent({
  props: {
    componentRef: Function,
    id: String,
    type: String,
    name: String,
    config: Object,
    elements: Array,
  },
  setup() {
    return () => null;
  },
});
