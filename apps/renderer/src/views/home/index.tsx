import { defineComponent, onMounted } from 'vue';
import { dismissAppLoading } from '@free-code/utils';

export default defineComponent({
  setup() {
    // 首页没有数据要等，挂载即可收掉首屏加载层
    onMounted(dismissAppLoading);
    return () => <>home</>;
  },
});
