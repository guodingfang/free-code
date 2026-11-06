import { computed, defineComponent, onMounted, ref } from 'vue';
import type { ComponentCategory, ComponentVO, LogItem, PageMeta } from '@free-code/types';
import {
  getComponentListApi,
  getDashboardStatsApi,
  getDocumentListApi,
  getLogListApi,
  getMetricListApi,
  getPageIndexListApi,
  getPageListApi,
  getVisitTrendApi,
  type DashboardApi,
  type DocumentItem,
  type MetricItem,
} from '@/api';
import { Page } from '@free-code/ui';
import { useRouter } from 'vue-router';
import RefreshCw from '~icons/lucide/refresh-cw';
import LayoutDashboard from '~icons/lucide/layout-dashboard';
import Clock from '~icons/lucide/clock';
import Plus from '~icons/lucide/plus';
import { cn } from '@/utils/cn';
import { formatClockTime } from '@/utils/time';
import StatCards from './components/StatCards';
import TrendPanel from './components/TrendPanel';
import PublishPanel from './components/PublishPanel';
import ComponentAssetPanel from './components/ComponentAssetPanel';
import KnowledgePanel from './components/KnowledgePanel';
import RecentPages from './components/RecentPages';
import RecentLogs from './components/RecentLogs';
import type { StatKey } from './constants';
import { todayDeltaPercent } from './utils';
import {
  contentClass,
  heroActionsClass,
  heroClass,
  heroContentClass,
  heroDescClass,
  heroIconClass,
  heroMainClass,
  heroMetaClass,
  heroTitleClass,
  heroTitleRowClass,
  primaryButtonClass,
  refreshButtonClass,
} from './styles';

/** 底部两块列表各取多少行：凑成一屏即可，多了要滚动，看板反而变糊 */
const RECENT_PAGE_SIZE = 6;
const RECENT_LOG_SIZE = 6;
/** 组件 / 知识库面板只给「最近维护」的几条，完整清单交给各自的列表页 */
const RECENT_COMPONENT_SIZE = 4;
const RECENT_DOCUMENT_SIZE = 4;
const RECENT_METRIC_SIZE = 3;

export default defineComponent({
  name: 'Dashboard',
  setup() {
    const router = useRouter();
    const stats = ref<DashboardApi.DashboardStats>({
      pageCount: 0,
      publishedCount: 0,
      templateCount: 0,
      userCount: 0,
      todayVisits: 0,
      totalVisits: 0,
    });
    const trend = ref<DashboardApi.VisitTrendPoint[]>([]);
    const trendDays = ref(30);
    // 页面三态没有专门接口：用页面列表按 status 过滤、pageSize=1 只取 total。
    // stats 里的 pageCount 实测和列表对不上（列表 4 个草稿时它仍是 0），页面类数字一律以列表为准。
    const statusCounts = ref({ published: 0, draft: 0, offline: 0 });
    const recentPages = ref<PageMeta[]>([]);
    const recentLogs = ref<LogItem[]>([]);
    const loading = ref(false);
    const trendLoading = ref(false);
    /** 最近一次成功拉数的时间，页头显示「更新于 HH:mm」 */
    const updatedAt = ref<Date | null>(null);

    // 组件 / 知识库是第二批请求：与核心指标分隔加载状态，任一模块不可用都不影响整页
    const componentCounts = ref<Record<ComponentCategory, number>>({ system: 0, composite: 0, business: 0 });
    const recentComponents = ref<ComponentVO[]>([]);
    const componentLoading = ref(false);
    const knowledgeCounts = ref({ documents: 0, metrics: 0, pageIndex: 0 });
    const recentDocuments = ref<DocumentItem[]>([]);
    const recentMetrics = ref<MetricItem[]>([]);
    const knowledgeLoading = ref(false);
    const refreshing = computed(
      () => loading.value || trendLoading.value || componentLoading.value || knowledgeLoading.value,
    );

    // 连点区间按钮时只认最后一次请求的返回值，避免慢请求回来把新数据盖掉
    let trendRequestId = 0;

    const fetchTrend = async (days: number) => {
      const requestId = ++trendRequestId;
      trendLoading.value = true;
      try {
        const trendData = await getVisitTrendApi(days);
        if (requestId !== trendRequestId) return;
        trend.value = Array.isArray(trendData) ? trendData : [];
      } finally {
        if (requestId === trendRequestId) trendLoading.value = false;
      }
    };

    const loadOverview = async () => {
      loading.value = true;
      try {
        // 六件事互不依赖，一次并发发完；任一失败都不阻塞其余卡片
        const [statsData, trendData, pageResult, publishedResult, draftResult, offlineResult, logResult] =
          await Promise.all([
            getDashboardStatsApi(),
            getVisitTrendApi(trendDays.value),
            getPageListApi({ page: 1, pageSize: RECENT_PAGE_SIZE }),
            getPageListApi({ page: 1, pageSize: 1, status: 'published' }),
            getPageListApi({ page: 1, pageSize: 1, status: 'draft' }),
            getPageListApi({ page: 1, pageSize: 1, status: 'offline' }),
            getLogListApi({ page: 1, pageSize: RECENT_LOG_SIZE }),
          ]);
        // 如实记录当前的限制（别写成「已集成」）：业务失败的判定点在 packages/request 的 preset-interceptors，
        // 它现在对非零 code **静默**返回 data 节点（既不抛也不提示），所以下面这段拿不到失败信号。
        // 实测该接口在空数据集上返回 `code: 5000 / data: {}`（HTTP 仍是 200），于是整页卡片会安静地显示 0，
        // 与「后端正常但确实没数据」无法区分 —— 要恢复提示，需在预设里让非零 code 抛出（见 api/request.ts 注释）。
        Object.assign(stats.value, statsData ?? {});
        trend.value = Array.isArray(trendData) ? trendData : [];
        recentPages.value = pageResult.list.slice(0, RECENT_PAGE_SIZE);
        statusCounts.value = {
          published: publishedResult.total,
          draft: draftResult.total,
          offline: offlineResult.total,
        };
        recentLogs.value = logResult.list.slice(0, RECENT_LOG_SIZE);
        updatedAt.value = new Date();
      } finally {
        loading.value = false;
      }
    };

    const loadComponentAssets = async () => {
      componentLoading.value = true;
      try {
        // 三个类别各取 total；最近维护直接复用列表接口的默认排序（updatedAt 倒序）
        const [systemResult, compositeResult, businessResult, recentResult] = await Promise.all([
          getComponentListApi({ page: 1, pageSize: 1, type: 'system' }),
          getComponentListApi({ page: 1, pageSize: 1, type: 'composite' }),
          getComponentListApi({ page: 1, pageSize: 1, type: 'business' }),
          getComponentListApi({ page: 1, pageSize: RECENT_COMPONENT_SIZE }),
        ]);
        componentCounts.value = {
          system: systemResult.total,
          composite: compositeResult.total,
          business: businessResult.total,
        };
        recentComponents.value = recentResult.list.slice(0, RECENT_COMPONENT_SIZE);
      } finally {
        componentLoading.value = false;
      }
    };

    const loadKnowledgeAssets = async () => {
      knowledgeLoading.value = true;
      try {
        const [documentResult, metricResult, pageIndexResult] = await Promise.all([
          getDocumentListApi({ page: 1, pageSize: RECENT_DOCUMENT_SIZE }),
          getMetricListApi({ page: 1, pageSize: RECENT_METRIC_SIZE }),
          getPageIndexListApi({ page: 1, pageSize: 1 }),
        ]);
        knowledgeCounts.value = {
          documents: documentResult.total,
          metrics: metricResult.total,
          pageIndex: pageIndexResult.total,
        };
        // 后端时间串是 `YYYY-MM-DD HH:mm:ss`，字典序即时间序；只保留最新几条，避免把整页搬上看板
        recentDocuments.value = [...documentResult.list]
          .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')))
          .slice(0, RECENT_DOCUMENT_SIZE);
        recentMetrics.value = metricResult.list.slice(0, RECENT_METRIC_SIZE);
      } finally {
        knowledgeLoading.value = false;
      }
    };

    const load = async () => {
      // 三批请求互不依赖：资产 / 知识库接口失败不能让核心指标整页空着
      await Promise.allSettled([loadOverview(), loadComponentAssets(), loadKnowledgeAssets()]);
    };

    const switchTrendDays = (days: number) => {
      if (days === trendDays.value) return;
      trendDays.value = days;
      void fetchTrend(days);
    };

    // 今日访问较昨日的环比：日期对不上（或没有昨日数据）时返回 null，卡片上就不显示这一行
    const todayDelta = computed(() => todayDeltaPercent(trend.value, stats.value.todayVisits));
    const updatedLabel = computed(() => (updatedAt.value ? formatClockTime(updatedAt.value) : ''));
    /** 页头副标题里的当天日期，setup 时取一次即可（页面切走再回来会重新挂载） */
    const todayLabel = new Date().toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    });

    // 指标卡的六个数：页面三态来自列表，其余来自 stats
    const statValues = computed<Record<StatKey, number>>(() => ({
      pageCount: statusCounts.value.published + statusCounts.value.draft + statusCounts.value.offline,
      publishedCount: statusCounts.value.published,
      templateCount: stats.value.templateCount,
      userCount: stats.value.userCount,
      todayVisits: stats.value.todayVisits,
      totalVisits: stats.value.totalVisits,
    }));

    onMounted(load);

    return () => (
      <Page v-loading={loading.value} element-loading-text="加载中…">
        {/* `.page-content` 是 flex 列但没有 gap：行与行的节奏由这一层统一给（16px） */}
        <div class={contentClass}>
          <header class={heroClass}>
            <div class={heroContentClass}>
              <div class={heroMainClass}>
                <span class={heroIconClass}>
                  <LayoutDashboard class="size-5.5" />
                </span>
                <div class="min-w-0">
                  <div class={heroTitleRowClass}>
                    <h2 class={heroTitleClass}>数据看板</h2>
                    <span class={heroMetaClass}>
                      <Clock class="size-3" />
                      {refreshing.value ? '正在同步' : updatedLabel.value ? `更新于 ${updatedLabel.value}` : '尚未同步'}
                    </span>
                  </div>
                  <p class={heroDescClass}>{todayLabel} · 页面、组件、知识库与访问的整体概览</p>
                </div>
              </div>
              <div class={heroActionsClass}>
                <button type="button" class={refreshButtonClass} disabled={refreshing.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', refreshing.value && 'animate-spin')} />
                  刷新
                </button>
                <button type="button" class={primaryButtonClass} onClick={() => router.push('/admin/pages')}>
                  <Plus class="size-3.5" />
                  新建页面
                </button>
              </div>
            </div>
          </header>

          <StatCards
            values={statValues.value}
            draftCount={statusCounts.value.draft}
            offlineCount={statusCounts.value.offline}
            todayDelta={todayDelta.value}
          />

          <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TrendPanel
              points={trend.value}
              days={trendDays.value}
              loading={loading.value || trendLoading.value}
              onChange={switchTrendDays}
            />
            <PublishPanel
              published={statusCounts.value.published}
              draft={statusCounts.value.draft}
              offline={statusCounts.value.offline}
              loading={loading.value}
            />
          </div>

          <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <ComponentAssetPanel
              counts={componentCounts.value}
              components={recentComponents.value}
              loading={componentLoading.value}
            />
            <KnowledgePanel
              counts={knowledgeCounts.value}
              documents={recentDocuments.value}
              metrics={recentMetrics.value}
              loading={knowledgeLoading.value}
            />
          </div>

          <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <RecentPages pages={recentPages.value} loading={loading.value} />
            <RecentLogs logs={recentLogs.value} loading={loading.value} />
          </div>
        </div>
      </Page>
    );
  },
});
