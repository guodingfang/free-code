import { computed, defineComponent } from 'vue';
import { Page, PageTabs, type PageTabsItem } from '@free-code/ui';
import EvalTab from './tabs/EvalTab';
import EvolveTab from './tabs/EvolveTab';
import QualityTab from './tabs/QualityTab';
import { activeQualityTab } from './tabs/activeTab';

/**
 * Agent 记忆：3 个页签（记忆 / 质量 / 评测）。
 *
 * 真正每次生成都起作用的是注入的记忆，所以默认落在「记忆」：
 * 记住了什么（记忆）→ 线上真实生成表现（质量）→ 回归与题库（评测）。
 * `evolve` 沿用旧值，避免已保存的页签值需要迁移。
 */
export default defineComponent({
  name: 'AiQuality',
  setup() {
    const tabList = computed<PageTabsItem[]>(() => [
      { label: '记忆', value: 'evolve', component: EvolveTab },
      { label: '质量', value: 'quality', component: QualityTab },
      { label: '评测', value: 'eval', component: EvalTab },
    ]);

    return () => (
      <Page>
        <PageTabs v-model={activeQualityTab.value} pageList={tabList.value} />
      </Page>
    );
  },
});
