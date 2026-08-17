import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import SystemElement from './SystemElement';
import CustomElement from './CustomElement';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const tabList: TabPaneProps[] = [
      { label: '系统组件', name: 'system', component: SystemElement },
      { label: '自定义组件', name: 'custom', component: CustomElement },
    ];
    const currentTabIndex = ref(tabList?.[0]?.name);

    return () => (
      <Tabs
        v-model={currentTabIndex.value}
        class={css(cs.hei_100, {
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
