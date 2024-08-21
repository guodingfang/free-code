import { ElButton } from 'element-plus';
import { defineComponent } from 'vue';
import { useCounterStore } from '@/store/modules/counter';
import { useRouter } from 'vue-router';
import Empty from '@/components/Empty';
import { storeToRefs } from 'pinia';

export default defineComponent({
  setup() {
    const router = useRouter();
    const counterStore = useCounterStore();
    const { count, doubleCount } = storeToRefs(counterStore);
    const { increment } = counterStore;
    return () => (
      <div>
        <div>
          <ElButton>count: {count.value}</ElButton>
          <ElButton>doubleCount: {doubleCount.value}</ElButton>
          <ElButton type="primary" onClick={() => increment()}>
            点我
          </ElButton>
          <ElButton onClick={() => router.push('/home')}>去首页</ElButton>
        </div>
        <Empty />
      </div>
    );
  },
});
