import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import Tabs from '@/components/Tabs';

export default defineComponent({
  setup() {
    const currentTabIndex = ref('1');
    const tabList = [
      { label: '属性', name: '1', component: '' },
      { label: '样式', name: '2', component: '' },
      { label: '事件', name: '3', component: '' },
      { label: '数据', name: '4', component: '' },
    ];
    return () => (
      <Tabs
        v-model={currentTabIndex.value}
        class={css({
          '.el-tabs__nav-scroll': {
            display: 'flex',
          },
          '.el-tabs__nav': {
            margin: 'auto',
          },
        })}
        options={tabList}
      />
    );
  },
});
