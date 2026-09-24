import { defineComponent, ref, onMounted } from 'vue';
import { css } from '@emotion/css';
import type { DashboardStats, VisitTrendPoint } from '@free-code/types';
import { getDashboardStats, getVisitTrend } from '@/api/dashboard';
import { useECharts } from '@free-code/plugins/echarts';
import { Page } from '@free-code/ui';

const CARD_DEFS: { key: keyof DashboardStats; label: string; color: string }[] = [
  { key: 'totalPages', label: '页面总数', color: '#409eff' },
  { key: 'publishedPages', label: '已发布', color: '#67c23a' },
  { key: 'draftPages', label: '草稿', color: '#e6a23c' },
  { key: 'offlinePages', label: '已下线', color: '#909399' },
  { key: 'totalUsers', label: '用户数', color: '#9254de' },
  { key: 'totalTemplates', label: '模板数', color: '#13c2c2' },
  { key: 'totalVisits', label: '总访问', color: '#409eff' },
  { key: 'todayVisits', label: '今日访问', color: '#fa8c16' },
];

export default defineComponent({
  name: 'Dashboard',
  setup() {
    const stats = ref<DashboardStats>({
      totalPages: 0,
      publishedPages: 0,
      offlinePages: 0,
      draftPages: 0,
      totalUsers: 0,
      totalTemplates: 0,
      totalVisits: 0,
      todayVisits: 0,
    });
    const trend = ref<VisitTrendPoint[]>([]);
    const loading = ref(false);

    // 访问趋势折线
    const { containerRef: trendRef } = useECharts(() => ({
      tooltip: { trigger: 'axis' },
      grid: { left: 48, right: 24, top: 40, bottom: 32 },
      xAxis: { type: 'category', boundaryGap: false, data: trend.value.map((point) => point.date) },
      yAxis: { type: 'value' },
      series: [
        {
          name: '访问量',
          type: 'line',
          smooth: true,
          showSymbol: false,
          areaStyle: { opacity: 0.15 },
          data: trend.value.map((point) => point.visits),
        },
      ],
    }));

    // 页面状态分布饼图
    const { containerRef: pieRef } = useECharts(() => ({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0 },
      series: [
        {
          name: '页面状态',
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { label: { show: true, fontWeight: 'bold' } },
          data: [
            { name: '已发布', value: stats.value.publishedPages, itemStyle: { color: '#67c23a' } },
            { name: '草稿', value: stats.value.draftPages, itemStyle: { color: '#e6a23c' } },
            { name: '已下线', value: stats.value.offlinePages, itemStyle: { color: '#909399' } },
          ],
        },
      ],
    }));

    const load = async () => {
      console.log('loading dashboard stats and trend');
      loading.value = true;
      try {
        const [statRes, trendRes] = await Promise.all([getDashboardStats(), getVisitTrend(30)]);
        if (statRes.code === 0) stats.value = statRes.data;
        if (trendRes.code === 0) trend.value = trendRes.data;
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    return () => (
      <Page class={css({ height: '100%' })} v-loading={loading.value}>
        {/* 统计卡片 */}
        <div class={css({ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px' })}>
          {CARD_DEFS.map((card) => (
            <div
              class={css({
                background: 'var(--el-bg-color)',
                borderRadius: '8px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(0,0,0,.06)',
                borderLeft: `4px solid ${card.color}`,
              })}
            >
              <div class={css({ fontSize: '13px', color: 'var(--el-text-color-secondary)' })}>{card.label}</div>
              <div class={css({ fontSize: '28px', fontWeight: 600, marginTop: '8px', color: card.color })}>
                {stats.value[card.key]}
              </div>
            </div>
          ))}
        </div>

        {/* 图表区 */}
        <div class={css({ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px', marginTop: '16px' })}>
          <div
            class={css({
              background: 'var(--el-bg-color)',
              borderRadius: '8px',
              padding: '16px',
              boxShadow: '0 2px 8px rgba(0,0,0,.06)',
            })}
          >
            <div class={css({ fontSize: '15px', fontWeight: 600, marginBottom: '8px' })}>近 30 天访问趋势</div>
            <div ref={trendRef} class={css({ height: '340px' })} />
          </div>
          <div
            class={css({
              background: 'var(--el-bg-color)',
              borderRadius: '8px',
              padding: '16px',
              boxShadow: '0 2px 8px rgba(0,0,0,.06)',
            })}
          >
            <div class={css({ fontSize: '15px', fontWeight: 600, marginBottom: '8px' })}>页面状态分布</div>
            <div ref={pieRef} class={css({ height: '340px' })} />
          </div>
        </div>
      </Page>
    );
  },
});
