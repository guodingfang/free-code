import { defineComponent, ref } from 'vue';
import { Tabs, TabPaneProps } from '@free-code/ui/src/Tabs';
import BaseElement from './BaseElement';
import GroupElement from './GroupElement';
import BusinessElement from './BusinessElement';
import { segmentTabsClass } from '../../../../styles/editorUi';

export default defineComponent({
  setup() {
    const tabList: TabPaneProps[] = [
      { label: '基础组件', name: 'base', component: BaseElement },
      // 组合 / 业务组件都要拉 `/components/list`：懒加载到首次点开，
      // 免得进编辑器就为两个没打开的页签各发一次同样的请求
      { label: '组合组件', lazy: true, name: 'group', component: GroupElement },
      { label: '业务组件', lazy: true, name: 'business', component: BusinessElement },
    ];
    const currentTabIndex = ref(tabList?.[0]?.name);

    return () => <Tabs v-model={currentTabIndex.value} class={[segmentTabsClass, 'h-full']} options={tabList} />;
  },
});
