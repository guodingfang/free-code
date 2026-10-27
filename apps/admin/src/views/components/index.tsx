import { defineComponent, ref } from 'vue';
import { Page, PageTabs, type PageTabsItem } from '@free-code/ui';
import CustomTab from './components/CustomTab';
import SystemTab from './components/SystemTab';

/* ======================== 主页面：双 Tab ======================== */

export default defineComponent({
  name: 'ComponentManage',
  setup() {
    const activeTab = ref('system');
    const tabList: PageTabsItem[] = [
      { label: '系统组件', value: 'system', component: SystemTab },
      { label: '自定义组件', value: 'custom', component: CustomTab },
    ];

    return () => (
      <Page>
        <PageTabs v-model={activeTab.value} pageList={tabList} />
      </Page>
    );
  },
});
