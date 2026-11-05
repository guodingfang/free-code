import { defineComponent, onBeforeUnmount, ref, watch } from 'vue';
import { ElSwitch } from 'element-plus';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Clock from '~icons/lucide/clock';
import ListChecks from '~icons/lucide/list-checks';
import LoaderCircle from '~icons/lucide/loader-circle';
import RefreshCw from '~icons/lucide/refresh-cw';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { getJobListApi, type JobItem } from '@/api';
import { Button } from '@free-code/ui';
import { DateTimeText, ListPage, MutedText, PlainText, RowTitle, StatusTag, useListQuery } from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { JOB_STATUS_LABEL, JOB_STATUS_TAG, JOB_TYPE_LABEL, jobColumns } from '../constants';
import { formatDuration } from './utils';
import JobDetailDialog from './components/JobDetailDialog';

const JOB_TYPE_OPTIONS = Object.entries(JOB_TYPE_LABEL).map(([value, label]) => ({ value, label }));
const JOB_STATUS_OPTIONS = Object.entries(JOB_STATUS_LABEL).map(([value, label]) => ({ value, label }));

/** 行首图标跟着状态走：扫列表时先看颜色定位失败 / 运行中的任务 */
const STATUS_CHIP: Record<string, { icon: any; className: string }> = {
  running: { icon: LoaderCircle, className: 'bg-primary/10 text-primary' },
  succeeded: { icon: CircleCheck, className: 'bg-success/10 text-success' },
  failed: { icon: CircleX, className: 'bg-danger/10 text-danger' },
  queued: { icon: Clock, className: 'bg-background-subtle text-foreground-secondary' },
  waiting_confirm: { icon: TriangleAlert, className: 'bg-warning/10 text-warning' },
};

export default defineComponent({
  name: 'KnowledgeJobs',
  setup() {
    const { options: moduleOptions } = useModuleOptions();

    const jobList = useListQuery<JobItem, { jobType: string; status: string; moduleId: string }>({
      fetcher: (params) => getJobListApi(params),
      initialQuery: () => ({ jobType: '', status: '', moduleId: '' }),
      pageSize: 20,
    });

    const detailVisible = ref(false);
    const detailJob = ref<JobItem | null>(null);

    const autoRefresh = ref(false);
    let autoRefreshTimer: number | undefined;

    const stopAutoRefresh = () => {
      if (autoRefreshTimer !== undefined) {
        window.clearInterval(autoRefreshTimer);
        autoRefreshTimer = undefined;
      }
    };

    // 自动刷新只服务于「盯运行中的任务」，打开详情时不打扰阅读
    watch(autoRefresh, (enabled) => {
      stopAutoRefresh();
      if (!enabled) return;
      autoRefreshTimer = window.setInterval(() => {
        if (!jobList.loading.value && !detailVisible.value) jobList.load();
      }, 10000);
    });

    onBeforeUnmount(stopAutoRefresh);

    const openDetail = (row: JobItem) => {
      detailJob.value = row;
      detailVisible.value = true;
    };

    return () => (
      <ListPage
        title="任务记录"
        description="执行日志，不做队列轮询；导入 / 发布后刷新即可看到记录"
        icon={ListChecks}
        count={jobList.pagination.total}
        countLabel="条任务"
        loading={jobList.loading.value}
        query={jobList.query}
        filters={[
          { key: 'jobType', type: 'select', placeholder: '全部任务类型', width: 160, options: JOB_TYPE_OPTIONS },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: JOB_STATUS_OPTIONS },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 176,
            filterable: true,
            options: moduleOptions.value,
          },
        ]}
        search={jobList.search}
        reset={jobList.reset}
        columns={jobColumns}
        data={jobList.list.value}
        pagination={jobList.pagination}
        pageSizes={[20, 50, 100]}
        onPageChange={jobList.changePage}
        rowClassName={() => 'cursor-pointer'}
        gridEvents={{ onCellClick: ({ row }: { row: JobItem }) => openDetail(row) }}
        cellSlots={{
          jobType: ({ row }: any) => {
            const statusChip = STATUS_CHIP[row.status];
            return (
              <RowTitle title={JOB_TYPE_LABEL[row.jobType] || row.jobType || '—'} subtitle={row.bizId || '无业务 ID'}>
                {{
                  icon: () =>
                    statusChip?.icon ? (
                      <statusChip.icon class={['size-3.5', row.status === 'running' && 'animate-spin']} />
                    ) : null,
                }}
              </RowTitle>
            );
          },
          status: ({ row }: any) => <StatusTag value={row.status} labels={JOB_STATUS_LABEL} types={JOB_STATUS_TAG} />,
          stage: ({ row }: any) =>
            row.stage ? (
              <span class="inline-flex items-center rounded-base bg-background-subtle px-1.5 py-px font-mono text-[11px] leading-4 text-foreground-secondary">
                {row.stage}
              </span>
            ) : (
              <MutedText />
            ),
          username: ({ row }: any) => <PlainText value={row.username || row.userId || '—'} />,
          latencyMs: ({ row }: any) =>
            row.latencyMs == null ? (
              <MutedText value={formatDuration(row.latencyMs)} />
            ) : (
              <span class="text-[13px] font-semibold tabular-nums text-foreground-emphasis">
                {formatDuration(row.latencyMs)}
              </span>
            ),
          startedAt: ({ row }: any) => <DateTimeText value={row.startedAt} />,
          finishedAt: ({ row }: any) => <DateTimeText value={row.finishedAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button
                size="small"
                link
                type="primary"
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  openDetail(row);
                }}
              >
                详情
              </Button>
            </span>
          ),
        }}
      >
        {{
          actions: () => (
            <>
              <label class="flex h-8 cursor-pointer items-center gap-2 rounded-base border border-border-light bg-background-white px-3 text-xs text-foreground-secondary transition-colors hover:border-primary/30">
                <ElSwitch v-model={autoRefresh.value} size="small" />
                自动刷新
              </label>
              <Button loading={jobList.loading.value} onClick={jobList.load}>
                <RefreshCw />
                刷新
              </Button>
            </>
          ),
          default: () => <JobDetailDialog v-model={detailVisible.value} job={detailJob.value} />,
        }}
      </ListPage>
    );
  },
});
