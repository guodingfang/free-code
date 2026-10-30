import { defineComponent } from 'vue';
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
