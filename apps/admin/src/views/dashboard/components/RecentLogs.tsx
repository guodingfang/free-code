import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag, ElTooltip } from 'element-plus';
import type { LogItem } from '@free-code/types';
import ScrollText from '~icons/lucide/scroll-text';
import EmptyState from '@/components/EmptyState';
import { formatRelativeTime, splitDateTime } from '@/utils/time';
import { cn } from '@/utils/cn';
import { TARGET_LABEL } from '@/views/logs/constants';
import PanelCard from './PanelCard';
import {
  listAvatarClass,
  listClass,
  listRowClass,
  listTimeClass,
  listTitleClass,
  listMetaClass,
  panelCenterClass,
} from '../styles';

/**
 * 操作动态。
 *
 * 谁在什么时候动了什么 —— 看板里唯一能反映「团队正在做什么」的数据源。
 * 详情串通常较长，压在行上的 tooltip 里，行内只留动作名与对象类型。
 */
export default defineComponent({
  name: 'DashboardRecentLogs',
  props: {
    logs: { type: Array as PropType<LogItem[]>, default: () => [] },
    loading: { type: Boolean, default: false },
  },
  setup(props) {
    const router = useRouter();
    const initialOf = (operator?: string | null) => (operator || '?').trim().charAt(0) || '?';
    const exactTimeOf = (value?: string | null) => {
      const { date, time } = splitDateTime(value);
      return time ? `${date} ${time}` : date;
    };

    return () => (
      <PanelCard
        title="操作动态"
        desc="最近的页面、模块与系统操作"
        icon={ScrollText}
        actionText="全部日志"
        onAction={() => router.push('/admin/system/logs')}
      >
        {props.logs.length ? (
          <div class={listClass}>
            {props.logs.map((log) => (
              <ElTooltip
                key={log.id}
                content={log.detail || log.actionLabel}
                placement="top"
                showAfter={400}
                disabled={!log.detail}
              >
                <div class={listRowClass}>
                  <span class={cn(listMetaClass, 'flex w-24 items-center gap-1.5')}>
                    <span class={listAvatarClass}>{initialOf(log.operator)}</span>
                    <span class="truncate">{log.operator || '—'}</span>
                  </span>
                  <span class={listTitleClass}>{log.actionLabel || log.action}</span>
                  <ElTag class="shrink-0" size="small" type="info">
                    {TARGET_LABEL[log.targetType] || log.targetType || '—'}
                  </ElTag>
                  <span class={cn(listTimeClass, 'w-18')} title={exactTimeOf(log.createdAt)}>
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              </ElTooltip>
            ))}
          </div>
        ) : props.loading ? null : (
          // 空态在整块面板里居中：否则会贴着标题，下面留一大片空白
          <div class={panelCenterClass}>
            <EmptyState description="暂无操作记录" hint="页面保存、发布等操作会记录在这里" />
          </div>
        )}
      </PanelCard>
    );
  },
});
