import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import { PropsConfig, StyleConfig, EventConfig, ApiConfig } from './components';

export default defineComponent({
  setup() {
    const tabList: TabPaneProps[] = [
      { label: '属性', name: 'props', component: PropsConfig },
      { label: '样式', name: 'style', component: StyleConfig },
      { label: '事件', name: 'event', component: EventConfig },
      { label: '数据', name: 'api', component: ApiConfig },
    ];
    const currentTabIndex = ref(tabList?.[0]?.name);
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
          '.el-tab-pane': {
            height: '100%',
          },
        })}
        options={tabList}
      />
    );
  },
});
