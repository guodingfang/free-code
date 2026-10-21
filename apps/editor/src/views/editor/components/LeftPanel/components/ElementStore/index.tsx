import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import BaseElement from './BaseElement';
import GroupElement from './GroupElement';
import BusinessElement from './BusinessElement';
import { segmentTabsClass } from '../../../../styles/editorUi';

export default defineComponent({
  setup() {
    const tabList: TabPaneProps[] = [
      { label: '基础组件', name: 'base', component: BaseElement },
      { label: '组合组件', name: 'group', component: GroupElement },
      { label: '业务组件', name: 'business', component: BusinessElement },
    ];
    const currentTabIndex = ref(tabList?.[0]?.name);

    return () => (
      <Tabs v-model={currentTabIndex.value} class={[segmentTabsClass, css({ height: '100%' })]} options={tabList} />
    );
  },
});
