import { defineComponent, ref } from 'vue';
import { Page, PageTabs, type PageTabsItem } from '@free-code/ui';
import componentTabs from './components/ComponentCategoryTab';

export default defineComponent({
  name: 'ComponentManage',
  setup() {
    const activeTab = ref('system');
    const tabList: PageTabsItem[] = [
      { label: '系统组件', value: 'system', component: componentTabs.system },
      { label: '组合组件', value: 'composite', component: componentTabs.composite },
      { label: '业务组件', value: 'business', component: componentTabs.business },
    ];

    return () => (
      <Page>
        <PageTabs v-model={activeTab.value} pageList={tabList} />
      </Page>
    );
  },
});
