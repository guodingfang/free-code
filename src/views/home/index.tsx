import { defineComponent } from 'vue';

export default defineComponent({
  setup() {
    // @ts-ignore
    const str: number = '123';
    return () => <>123123</>;
  },
});
