import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import BaseElement from './BaseElement';
import GroupElement from './GroupElement';
import BusinessElement from './BusinessElement';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const tabList: TabPaneProps[] = [
      { label: '基础组件', name: 'base', component: BaseElement },
      { label: '组合组件', name: 'group', component: GroupElement },
      { label: '业务组件', name: 'business', component: BusinessElement },
    ];
    const currentTabIndex = ref(tabList?.[0]?.name);

    return () => (
      <Tabs
        v-model={currentTabIndex.value}
        class={css(cs.hei_100, {
          '.el-tabs__item': {
            padding: '0 12px',
          },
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
