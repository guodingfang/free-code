import type { FunctionalComponent } from 'vue';
import type { PageStatus } from '@free-code/types';
import FileText from '~icons/lucide/file-text';
import CircleCheck from '~icons/lucide/circle-check';
import LayoutTemplate from '~icons/lucide/layout-template';
import Users from '~icons/lucide/users';
import Eye from '~icons/lucide/eye';
import Activity from '~icons/lucide/activity';

/**
 * 顶部指标卡。
 *
 * 强调色只走语义 token：`primary` 是普通体量指标，`success` 留给「已发布」这个健康度指标，
 * 主题色一改整排跟着变，不会和用户选的主色打架。
 *
 * ⚠️ 数值不直接取 `DashboardStatsVO` 的 `pageCount`：实测它和页面状态对不上
 * （列表里 4 个草稿，stats 仍是 `pageCount: 0`），页面类数字统一改由 `/pages/list`
 * 按 status 过滤后取 total 推导，看板内部才不会自相矛盾。
 */
export type StatKey =
  | 'pageCount'
  | 'publishedCount'
  | 'templateCount'
  | 'userCount'
  | 'todayVisits'
  | 'totalVisits';

export interface StatCardDef {
  key: StatKey;
  label: string;
  icon: FunctionalComponent;
  tone: 'primary' | 'success';
}

export const STAT_CARDS: StatCardDef[] = [
  { key: 'pageCount', label: '页面总数', icon: FileText, tone: 'primary' },
  { key: 'publishedCount', label: '已发布', icon: CircleCheck, tone: 'success' },
  { key: 'templateCount', label: '模板数', icon: LayoutTemplate, tone: 'primary' },
  { key: 'userCount', label: '用户数', icon: Users, tone: 'primary' },
  { key: 'todayVisits', label: '今日访问', icon: Eye, tone: 'primary' },
  { key: 'totalVisits', label: '总访问', icon: Activity, tone: 'primary' },
];

/** 访问趋势的区间切换：只提供后端 `days` 参数能给的两档 */
export const TREND_RANGES = [
  { value: 7, label: '近 7 天' },
  { value: 30, label: '近 30 天' },
];

/** 环形图与图例的固定顺序：已发布 → 草稿 → 已下线（与页面列表的状态顺序一致） */
export const PAGE_STATUS_ORDER: PageStatus[] = ['published', 'draft', 'offline'];

/** 图例圆点：与页面管理列表的 Tag 颜色同一套语义（success / info / warning） */
export const PAGE_STATUS_DOT: Record<PageStatus, string> = {
  published: 'bg-success',
  draft: 'bg-info',
  offline: 'bg-warning',
};

/** canvas 不认 Tailwind 类名，环形图里直接写 token，明暗切换由 useECharts 重新解析 */
export const PAGE_STATUS_COLOR: Record<PageStatus, string> = {
  published: 'var(--success-color)',
  draft: 'var(--info-color)',
  offline: 'var(--warning-color)',
};
