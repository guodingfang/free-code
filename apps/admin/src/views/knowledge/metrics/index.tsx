import { computed, defineComponent, onActivated, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Page, PageTabs, type PageTabsItem } from '@free-code/ui';
import { getMetricSuggestionListApi } from '@/api';
import { useModuleOptions } from '@/composables/useModuleOptions';
import MetricListTab from './components/MetricListTab';
import MetricSuggestionsTab from './components/MetricSuggestionsTab';

export default defineComponent({
  name: 'KnowledgeMetrics',
  setup() {
    const route = useRoute();
    const { modules } = useModuleOptions();

    const activeTab = ref('metrics');
    const pendingTotal = ref(0);
    const suggestionDocumentId = ref('');

    /** 上传提示会带 `?tab=suggestions&documentId=...` 跳进来，页面被 keepAlive 时也要响应 */
    const syncFromRoute = () => {
      activeTab.value = route.query.tab === 'suggestions' ? 'suggestions' : 'metrics';
      suggestionDocumentId.value = typeof route.query.documentId === 'string' ? route.query.documentId : '';
    };
    syncFromRoute();
    watch(() => route.query, syncFromRoute);

    const refreshPendingTotal = async () => {
      try {
        const { total } = await getMetricSuggestionListApi({ status: 'pending', page: 1, pageSize: 1 });
        pendingTotal.value = total;
      } catch {
        /* 徽标是附加信息，查询失败不打断页面 */
      }
    };
    onMounted(refreshPendingTotal);
    // keepAlive 页面回到前台时徽标可能已过期，重新拉一次全局待建数
    onActivated(refreshPendingTotal);

    const tabList = computed<PageTabsItem[]>(() => [
      {
        label: '指标',
        value: 'metrics',
        component: MetricListTab,
        props: { modules: modules.value },
      },
      {
        label: '待建指标',
        value: 'suggestions',
        badge: pendingTotal.value,
        component: MetricSuggestionsTab,
        props: {
          modules: modules.value,
          documentId: suggestionDocumentId.value,
          // 子页的列表可能带文档筛选，数量不等于全局待建数，这里只触发全局重查
          onCountChange: () => {
            void refreshPendingTotal();
          },
        },
      },
    ]);

    return () => (
      <Page>
        <PageTabs v-model={activeTab.value} pageList={tabList.value} />
      </Page>
    );
  },
});
