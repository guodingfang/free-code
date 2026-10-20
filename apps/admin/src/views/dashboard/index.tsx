import { defineComponent, ref, onMounted } from 'vue';
import { css } from '@emotion/css';
import { getDashboardStatsApi, getVisitTrendApi, type DashboardApi } from '@/api';
import { useECharts } from '@free-code/plugins/echarts';
import { Page } from '@free-code/ui';

/** 卡片字段全部来自后端 DashboardStatsVO，没有占位假数据 */
const CARD_DEFS: { key: keyof DashboardApi.DashboardStats; label: string; color: string }[] = [
  { key: 'pageCount', label: '页面总数', color: '#409eff' },
  { key: 'publishedCount', label: '已发布', color: '#67c23a' },
  { key: 'templateCount', label: '模板数', color: '#13c2c2' },
  { key: 'userCount', label: '用户数', color: '#9254de' },
  { key: 'todayVisits', label: '今日访问', color: '#fa8c16' },
  { key: 'totalVisits', label: '总访问', color: '#409eff' },
];

export default defineComponent({
  name: 'Dashboard',
  setup() {
    const stats = ref<DashboardApi.DashboardStats>({
      pageCount: 0,
      publishedCount: 0,
      templateCount: 0,
      userCount: 0,
      todayVisits: 0,
      totalVisits: 0,
    });
    const trend = ref<DashboardApi.VisitTrendPoint[]>([]);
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

    // 页面发布情况饼图。
    // 只有二元：后端 DashboardStatsVO 只给 pageCount 与 publishedCount，
    // 没有草稿/下线/废弃的拆分，所以未发布 = pageCount - publishedCount，不做假数据。
    const { containerRef: pieRef } = useECharts(() => ({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0 },
      series: [
        {
          name: '发布情况',
          type: 'pie',
          radius: ['45%', '70%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: 'transparent', borderWidth: 2 },
          label: { show: false },
          emphasis: { label: { show: true, fontWeight: 'bold' } },
          data: [
            { name: '已发布', value: stats.value.publishedCount, itemStyle: { color: '#67c23a' } },
            {
              name: '未发布',
              value: Math.max(stats.value.pageCount - stats.value.publishedCount, 0),
              itemStyle: { color: '#909399' },
            },
          ],
        },
      ],
    }));

    const load = async () => {
      loading.value = true;
      try {
        const [statsData, trendData] = await Promise.all([getDashboardStatsApi(), getVisitTrendApi(30)]);
        // 如实记录当前的限制（别写成「已集成」）：业务失败的判定点在 packages/request 的 preset-interceptors，
        // 它现在对非零 code **静默**返回 data 节点（既不抛也不提示），所以下面这段拿不到失败信号。
        // 实测该接口在空数据集上返回 `code: 5000 / data: {}`（HTTP 仍是 200），于是整页卡片会安静地显示 0，
        // 与「后端正常但确实没数据」无法区分 —— 要恢复提示，需在预设里让非零 code 抛出（见 api/request.ts 注释）。
        Object.assign(stats.value, statsData);
        trend.value = Array.isArray(trendData) ? trendData : [];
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
                background: 'var(--background-color)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '20px',
                boxShadow: 'var(--card-shadow, 0 2px 8px rgba(0,0,0,.06))',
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
              background: 'var(--background-color)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '16px',
              boxShadow: 'var(--card-shadow, 0 2px 8px rgba(0,0,0,.06))',
            })}
          >
            <div class={css({ fontSize: '15px', fontWeight: 600, marginBottom: '8px' })}>近 30 天访问趋势</div>
            <div ref={trendRef} class={css({ height: '340px' })} />
          </div>
          <div
            class={css({
              background: 'var(--background-color)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '16px',
              boxShadow: 'var(--card-shadow, 0 2px 8px rgba(0,0,0,.06))',
            })}
          >
            <div class={css({ fontSize: '15px', fontWeight: 600, marginBottom: '8px' })}>页面发布情况</div>
            <div ref={pieRef} class={css({ height: '340px' })} />
          </div>
        </div>
      </Page>
    );
  },
});
