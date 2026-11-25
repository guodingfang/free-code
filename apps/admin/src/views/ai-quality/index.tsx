import { computed, defineComponent } from 'vue';
import { Page, PageTabs, type PageTabsItem } from '@free-code/ui';
import EvalTab from './tabs/EvalTab';
import EvolveTab from './tabs/EvolveTab';
import OverviewTab from './tabs/OverviewTab';
import QualityTab from './tabs/QualityTab';
import { activeQualityTab } from './tabs/activeTab';

/**
 * 生成质量：4 个页签。
 *
 * 旧版是 6 个页签（成长趋势 / 组件知识 / 范例池 / 演进变体 / 评测用例 / 基线漂移），
 * 那是把「数据集合」暴露成了导航。现在按用户打开页面时的四个问题切分：
 * 现在行不行（总览）→ 在变好还是变坏（质量）→ 改动有没有搞坏（评测）→ 该改什么（自成长）。
 */
export default defineComponent({
  name: 'AiQuality',
  setup() {
    const tabList = computed<PageTabsItem[]>(() => [
      { label: '总览', value: 'overview', component: OverviewTab },
      { label: '质量', value: 'quality', component: QualityTab },
      { label: '评测', value: 'eval', component: EvalTab },
      { label: '自成长', value: 'evolve', component: EvolveTab },
    ]);

    return () => (
      <Page>
        <PageTabs v-model={activeQualityTab.value} pageList={tabList.value} />
      </Page>
    );
  },
});
