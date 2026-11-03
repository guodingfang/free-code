import { defineComponent, onMounted } from 'vue';
import { dismissAppLoading } from '@free-code/utils';

export default defineComponent({
  setup() {
    onMounted(dismissAppLoading);
    return () => <>home</>;
  },
});
