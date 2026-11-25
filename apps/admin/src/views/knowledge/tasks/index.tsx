import { computed, defineComponent, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Ban from '~icons/lucide/ban';
import CircleCheck from '~icons/lucide/circle-check';
import CircleX from '~icons/lucide/circle-x';
import Clock from '~icons/lucide/clock';
import FileText from '~icons/lucide/file-text';
import Hourglass from '~icons/lucide/hourglass';
import LayoutList from '~icons/lucide/layout-list';
import ListTodo from '~icons/lucide/list-todo';
import LoaderCircle from '~icons/lucide/loader-circle';
import RefreshCw from '~icons/lucide/refresh-cw';
import SquareTerminal from '~icons/lucide/square-terminal';
import Trash2 from '~icons/lucide/trash-2';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { useUserStore } from '@free-code/store';
import { Button, Dialog, Page } from '@free-code/ui';
import {
  cancelTaskApi,
  cleanupTasksApi,
  getTaskListApi,
  getTaskStatsApi,
  retryTaskApi,
  type KnowledgeTaskItem,
  type KnowledgeTaskStats,
} from '@/api';
import EmptyState from '@/components/EmptyState';
import {
  ChipText,
  countChipClass,
  countChipValueClass,
  DateTimeText,
  ListFilters,
  ListPanel,
  ListTable,
  PlainText,
  RowActions,
  RowTitle,
  StatusTag,
  useListQuery,
  type ListFilterField,
  type RowAction,
} from '@/components/list';
import { store } from '@/store';
import { confirmAction } from '@/utils/confirm';
import { cn } from '@/utils/cn';
import {
  TASK_STAGE_LABEL,
  TASK_STATUS_LABEL,
  TASK_STATUS_OPTIONS,
  TASK_STATUS_TAG,
  TASK_TYPE_LABEL,
  TASK_TYPE_OPTIONS,
  taskStageLabel,
  taskColumns,
} from '../constants';
import TaskDetailDialog from './components/TaskDetailDialog';
import {
  monoCellClass,
  pollingChipClass,
  progressFillClass,
  progressRowClass,
  progressTrackClass,
  progressValueClass,
  statAlertValueClass,
  statBodyClass,
  statCardClass,
  statChipClass,
  statGridClass,
  statLabelClass,
  statStaticCardClass,
  statValueClass,
} from './styles';
import { detailPreClass, sectionTitleClass } from '../styles';

const POLL_INTERVAL_MS = 5000;
const ACTIVE_STATUSES = new Set(['queued', 'running']);

const STATUS_CHIP: Record<string, { icon: any; className: string }> = {
  queued: { icon: Clock, className: 'text-primary' },
  running: { icon: LoaderCircle, className: 'text-warning' },
  succeeded: { icon: CircleCheck, className: 'text-success' },
  failed: { icon: CircleX, className: 'text-danger' },
  cancelled: { icon: Ban, className: 'text-foreground-secondary' },
};

const STAT_ITEMS = [
  { key: 'queued', label: '排队中', icon: Clock, chipClass: 'bg-primary/10 text-primary' },
  { key: 'running', label: '运行中', icon: LoaderCircle, chipClass: 'bg-warning/10 text-warning' },
  { key: 'succeeded', label: '成功', icon: CircleCheck, chipClass: 'bg-success/10 text-success' },
  { key: 'failed', label: '失败', icon: CircleX, chipClass: 'bg-danger/10 text-danger' },
  { key: 'cancelled', label: '已取消', icon: Ban, chipClass: 'bg-background-subtle text-foreground-secondary' },
] as const;

const ALERT_TONES = {
  wait: { warningAt: 600, chip: 'bg-warning/10 text-warning', value: 'text-warning' },
  failure: { dangerAt: 20, chip: 'bg-danger/10 text-danger', value: 'text-danger' },
} as const;

const ENQUEUE_EXAMPLE = `# 文档重建（业务页提交任务的同一接口）
curl -X POST "$BASE/api/knowledge/tasks/enqueue" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"taskType":"document_reindex","bizId":"<documentId>","payload":{"version":1}}'

# 页面索引重建
curl -X POST "$BASE/api/knowledge/tasks/enqueue" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"taskType":"page_index_rebuild","bizId":"<pageId>","moduleId":10}'`;

/** 积压时长按「人话」给：600 秒阈值下最常看到的是分钟级 */
function formatWait(seconds: number): string {
  if (!seconds) return '—';
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分 ${seconds % 60} 秒`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

const FILTER_FIELDS: ListFilterField[] = [
  { key: 'taskType', type: 'select', placeholder: '全部任务类型', width: 168, options: TASK_TYPE_OPTIONS },
  { key: 'status', type: 'select', placeholder: '全部状态', width: 136, options: TASK_STATUS_OPTIONS },
  { key: 'bizId', placeholder: '业务 ID', width: 220 },
];

const progressToneClass = (status: string): string => {
  if (status === 'succeeded') return 'bg-success';
  if (status === 'failed') return 'bg-danger';
  if (status === 'running') return 'bg-warning';
  if (status === 'cancelled') return 'bg-foreground-secondary';
  return 'bg-primary';
};

export default defineComponent({
  name: 'KnowledgeTasks',
  setup() {
    const router = useRouter();
    const userStore = useUserStore(store);
    /** 提交 / 取消 / 重试 / 清理都是 manage；只有「详情」属于 view */
    const canManage = computed(() => userStore.hasActionPermission('knowledge:task:manage'));

    const emptyStats = (): KnowledgeTaskStats => ({
      total: 0,
      queued: 0,
      running: 0,
      succeeded: 0,
      failed: 0,
      cancelled: 0,
      oldestQueuedAt: '',
      oldestQueuedWaitSeconds: 0,
      succeeded24h: 0,
      failed24h: 0,
      failureRate24h: 0,
    });
    const stats = ref<KnowledgeTaskStats>(emptyStats());

    const taskList = useListQuery<KnowledgeTaskItem, { taskType: string; status: string; bizId: string }>({
      fetcher: (params) => getTaskListApi(params),
      initialQuery: () => ({ taskType: '', status: '', bizId: '' }),
      pageSize: 20,
      immediate: false,
    });

    const loadStats = async () => {
      try {
        stats.value = await getTaskStatsApi();
      } catch {
        /* 统计是附加信息，失败不打断列表 */
      }
    };

    const loadAll = async (options?: { silent?: boolean }) => {
      await Promise.all([loadStats(), taskList.load(options)]);
    };

    const hasActive = computed(() => taskList.list.value.some((task) => ACTIVE_STATUSES.has(task.status)));

    const alertCards = computed(() => {
      const backlog = stats.value.oldestQueuedWaitSeconds;
      const failureRate = stats.value.failureRate24h;
      return [
        {
          key: 'wait',
          label: '最早等待',
          icon: Hourglass,
          value: formatWait(backlog),
          chipClass: ALERT_TONES.wait.chip,
          valueClass: backlog > ALERT_TONES.wait.warningAt ? ALERT_TONES.wait.value : 'text-foreground-emphasis',
          title: stats.value.oldestQueuedAt
            ? `最早排队任务提交于 ${stats.value.oldestQueuedAt}`
            : '当前没有排队中的任务',
        },
        {
          key: 'failure',
          label: '24h 失败率',
          icon: TriangleAlert,
          value: `${failureRate.toFixed(1)}%`,
          chipClass: ALERT_TONES.failure.chip,
          valueClass:
            failureRate > ALERT_TONES.failure.dangerAt ? ALERT_TONES.failure.value : 'text-foreground-emphasis',
          title: `24h 成功 ${stats.value.succeeded24h} 个、失败 ${stats.value.failed24h} 个`,
        },
      ];
    });

    const exampleVisible = ref(false);

    let pollTimer: number | undefined;
    let polling = false;

    const stopPolling = () => {
      if (pollTimer !== undefined) {
        window.clearInterval(pollTimer);
        pollTimer = undefined;
      }
    };

    const poll = async () => {
      if (document.hidden || polling) return;
      polling = true;
      try {
        await loadAll({ silent: true });
      } finally {
        polling = false;
        // 全部结束后停止：轮询只服务于排队 / 运行中的任务
        if (!hasActive.value) stopPolling();
      }
    };

    const startPolling = () => {
      if (pollTimer !== undefined || document.hidden) return;
      pollTimer = window.setInterval(() => {
        void poll();
      }, POLL_INTERVAL_MS);
    };

    watch(hasActive, (active) => {
      if (active) startPolling();
      else stopPolling();
    });

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
        return;
      }
      if (!hasActive.value) return;
      startPolling();
      void poll();
    };

    const detailVisible = ref(false);
    const detailTask = ref<KnowledgeTaskItem | null>(null);

    const openDetail = (row: KnowledgeTaskItem) => {
      detailTask.value = row;
      detailVisible.value = true;
    };

    const focusStatus = (status: string) => {
      taskList.query.status = taskList.query.status === status ? '' : status;
      void taskList.search();
    };

    const actingId = ref('');
    const cleaning = ref(false);

    const cancelTask = async (row: KnowledgeTaskItem) => {
      const queued = row.status === 'queued';
      const confirmed = await confirmAction(
        queued ? '排队中的任务会立即取消。' : '运行中的任务会先请求协作取消，执行器在下一个检查点停下。',
        { title: '取消任务', confirmText: queued ? '取消任务' : '请求取消' },
      );
      if (!confirmed) return;
      actingId.value = row.id;
      try {
        await cancelTaskApi(row.id);
        ElMessage.success(queued ? '任务已取消' : '已提交取消请求');
        await loadAll({ silent: true });
      } catch {
        /* 已结束的任务后端返回 1103，提示由响应拦截器给出 */
      } finally {
        if (actingId.value === row.id) actingId.value = '';
      }
    };

    const retryTask = async (row: KnowledgeTaskItem) => {
      actingId.value = row.id;
      try {
        await retryTaskApi(row.id);
        ElMessage.success('已重新入队');
        await loadAll({ silent: true });
      } catch {
        /* 非 failed / cancelled 状态后端返回 1103 */
      } finally {
        if (actingId.value === row.id) actingId.value = '';
      }
    };

    const cleanup = async () => {
      let days: number;
      try {
        const { value } = await ElMessageBox.prompt(
          '清理 N 天前成功 / 已取消的任务记录。失败任务按独立的保留期清理（默认 90 天），不跟这里的天数走；排队中与运行中的任务不受影响。',
          '清理历史任务',
          {
            inputValue: '7',
            inputPlaceholder: '天数（1–365）',
            inputValidator: (input: string) => {
              const parsed = Number(input);
              return (Number.isInteger(parsed) && parsed >= 1 && parsed <= 365) || '天数需为 1–365 的整数';
            },
            confirmButtonText: '清理',
            cancelButtonText: '取消',
            confirmButtonClass: 'el-button--danger',
            type: 'warning',
          },
        );
        days = Number(value);
      } catch {
        return;
      }
      cleaning.value = true;
      try {
        const removed = await cleanupTasksApi(days);
        ElMessage.success(removed > 0 ? `已清理 ${removed} 条任务` : '没有可清理的任务');
        await loadAll({ silent: true });
      } catch {
        /* 提示由响应拦截器给出 */
      } finally {
        cleaning.value = false;
      }
    };

    const rowActions = (row: KnowledgeTaskItem): RowAction[] => {
      const actions: RowAction[] = [{ key: 'detail', label: '详情', type: 'default', onClick: () => openDetail(row) }];
      if (!canManage.value) return actions;
      if (row.status === 'queued' || row.status === 'running') {
        actions.push(
          row.cancelRequested
            ? {
                key: 'cancelling',
                label: '取消中',
                type: 'default',
                loading: true,
                disabled: true,
                title: '已提交取消请求，等待执行器在检查点停下',
                onClick: () => {},
              }
            : {
                key: 'cancel',
                label: '取消',
                type: 'danger',
                loading: actingId.value === row.id,
                onClick: () => {
                  void cancelTask(row);
                },
              },
        );
      }
      if (row.status === 'failed' || row.status === 'cancelled') {
        actions.push({
          key: 'retry',
          label: '重试',
          type: 'primary',
          loading: actingId.value === row.id,
          onClick: () => {
            void retryTask(row);
          },
        });
      }
      return actions;
    };

    onMounted(() => {
      document.addEventListener('visibilitychange', handleVisibilityChange);
      void loadAll();
    });
    onBeforeUnmount(() => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopPolling();
    });

    // keepAlive：首次挂载与 onActivated 会连着触发，跳过第一次避免重复拉取
    let activatedOnce = false;
    onActivated(() => {
      if (!activatedOnce) {
        activatedOnce = true;
        return;
      }
      void loadAll({ silent: true });
      if (hasActive.value) startPolling();
    });
    onDeactivated(stopPolling);

    return () => (
      <Page>
        <div class={statGridClass}>
          {STAT_ITEMS.map((item) => (
            <button
              type="button"
              key={item.key}
              class={statCardClass}
              data-active={taskList.query.status === item.key}
              onClick={() => focusStatus(item.key)}
            >
              <span class={cn(statChipClass, item.chipClass)}>
                <item.icon class="size-4" />
              </span>
              <span class={statBodyClass}>
                <span class={statLabelClass}>{item.label}</span>
                <span class={statValueClass}>{stats.value[item.key]}</span>
              </span>
            </button>
          ))}
          {alertCards.value.map((card) => (
            <div key={card.key} class={statStaticCardClass} title={card.title}>
              <span class={cn(statChipClass, card.chipClass)}>
                <card.icon class="size-4" />
              </span>
              <span class={statBodyClass}>
                <span class={statLabelClass}>{card.label}</span>
                <span class={cn(statAlertValueClass, card.valueClass)}>{card.value}</span>
              </span>
            </div>
          ))}
        </div>

        <ListPanel
          title="任务中心"
          description="文档导入 / 重建等任务走统一队列；存在排队或运行中的任务时每 5 秒自动刷新"
          icon={ListTodo}
        >
          {{
            badge: () => (
              <>
                <ElTag size="small" type="info">
                  内部
                </ElTag>
                <span class={countChipClass}>
                  共 <span class={countChipValueClass}>{stats.value.total}</span> 个任务
                </span>
                {hasActive.value ? (
                  <span class={pollingChipClass}>
                    <LoaderCircle class="size-3 animate-spin" />
                    自动刷新中
                  </span>
                ) : null}
              </>
            ),
            actions: () => (
              <>
                {canManage.value ? (
                  <Button loading={cleaning.value} onClick={cleanup}>
                    <Trash2 />
                    清理历史
                  </Button>
                ) : null}
                <Button
                  loading={taskList.loading.value}
                  onClick={() => {
                    void loadAll();
                  }}
                >
                  <RefreshCw />
                  刷新
                </Button>
              </>
            ),
            toolbar: () => (
              <ListFilters
                model={taskList.query}
                fields={FILTER_FIELDS}
                loading={taskList.loading.value}
                onSearch={taskList.search}
                onReset={taskList.reset}
              />
            ),
            default: () => (
              <ListTable
                columns={taskColumns}
                data={taskList.list.value}
                loading={taskList.loading.value}
                pagination={taskList.pagination}
                pageSizes={[20, 50, 100]}
                onPageChange={taskList.changePage}
                onRowClick={openDetail}
                cellSlots={{
                  taskType: ({ row }: { row: KnowledgeTaskItem }) => {
                    const chip = STATUS_CHIP[row.status];
                    return (
                      <RowTitle title={TASK_TYPE_LABEL[row.taskType] || row.taskType || '—'} subtitle={row.id}>
                        {{
                          icon: () =>
                            chip ? (
                              <chip.icon
                                class={['size-3.5', chip.className, row.status === 'running' && 'animate-spin']}
                              />
                            ) : null,
                        }}
                      </RowTitle>
                    );
                  },
                  bizId: ({ row }: { row: KnowledgeTaskItem }) => (
                    <span class={monoCellClass} title={row.bizId}>
                      {row.bizId || '—'}
                    </span>
                  ),
                  status: ({ row }: { row: KnowledgeTaskItem }) => (
                    <span title={row.status === 'failed' && row.lastError ? row.lastError : undefined}>
                      <StatusTag value={row.status} labels={TASK_STATUS_LABEL} types={TASK_STATUS_TAG} />
                    </span>
                  ),
                  progress: ({ row }: { row: KnowledgeTaskItem }) => {
                    const value = row.status === 'succeeded' ? 100 : row.status === 'queued' ? 0 : row.progress;
                    return (
                      <span class={progressRowClass}>
                        <span class={progressTrackClass}>
                          <span
                            class={cn(progressFillClass, progressToneClass(row.status))}
                            style={{ width: `${value}%` }}
                          />
                        </span>
                        <span class={progressValueClass}>{row.status === 'queued' ? '等待中' : `${value}%`}</span>
                      </span>
                    );
                  },
                  stage: ({ row }: { row: KnowledgeTaskItem }) => (
                    <ChipText value={row.status === 'queued' ? '等待执行' : taskStageLabel(row.stage)} />
                  ),
                  attempts: ({ row }: { row: KnowledgeTaskItem }) => (
                    <span class="text-[12px] tabular-nums text-foreground">
                      {row.attempts}
                      <span class="text-foreground-secondary">/{row.maxAttempts}</span>
                    </span>
                  ),
                  operator: ({ row }: { row: KnowledgeTaskItem }) => (
                    <PlainText value={row.operator || row.createdBy} />
                  ),
                  createdAt: ({ row }: { row: KnowledgeTaskItem }) => <DateTimeText value={row.createdAt} />,
                  updatedAt: ({ row }: { row: KnowledgeTaskItem }) => <DateTimeText value={row.updatedAt} />,
                  action: ({ row }: { row: KnowledgeTaskItem }) => <RowActions actions={rowActions(row)} />,
                  empty: () => (
                    <EmptyState
                      description="当前没有任务"
                      hint="页面索引重建、文档导入 / 重建索引、文档级向量重建已接入队列；上传新文件与模块级向量重建仍是同步接口，不会产生任务记录。"
                    >
                      {{
                        action: () => (
                          <div class="flex flex-wrap items-center justify-center gap-2">
                            <Button onClick={() => (exampleVisible.value = true)}>
                              <SquareTerminal />
                              查看接口示例
                            </Button>
                            <Button onClick={() => router.push('/admin/knowledge/documents')}>
                              <FileText />
                              去文档管理
                            </Button>
                            <Button onClick={() => router.push('/admin/knowledge/page-index')}>
                              <LayoutList />
                              去页面索引
                            </Button>
                          </div>
                        ),
                      }}
                    </EmptyState>
                  ),
                }}
              />
            ),
          }}
        </ListPanel>

        <TaskDetailDialog v-model={detailVisible.value} task={detailTask.value} />

        <Dialog
          modelValue={exampleVisible.value}
          title="接口示例"
          width="640px"
          appendToBody
          onUpdate:modelValue={(value: boolean) => (exampleVisible.value = value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-2">
                <p class="text-[12px] leading-5 text-foreground-secondary">
                  与任务中心页面用的是同一个接口；不传 idempotencyKey 时，同 taskType + bizId + payload
                  重复提交不会新建。
                </p>
                <span class={sectionTitleClass}>curl</span>
                <pre class={detailPreClass}>{ENQUEUE_EXAMPLE}</pre>
              </div>
            ),
          }}
        </Dialog>
      </Page>
    );
  },
});
