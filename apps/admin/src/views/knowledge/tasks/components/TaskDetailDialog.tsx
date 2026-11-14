import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElMessage, ElTag } from 'element-plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import { Button, Dialog, copyText } from '@free-code/ui';
import type { KnowledgeTaskItem } from '@/api';
import { getTaskDetailApi } from '@/api';
import EmptyState from '@/components/EmptyState';
import { DetailCopyValue, DetailInfoGrid, DetailStatGrid } from '@/components/DetailInfo';
import { codeChipClass } from '@/style/detail-layout';
import { TASK_STAGE_LABEL, TASK_STATUS_LABEL, TASK_STATUS_TAG, TASK_TYPE_LABEL } from '../../constants';
import { detailPreClass, sectionTitleClass } from '../../styles';

/** payload 是后端不透明 JSON，格式化失败就原样展示 */
function prettyJson(value: Record<string, unknown> | null | undefined): string {
  if (!value || !Object.keys(value).length) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export default defineComponent({
  name: 'KnowledgeTaskDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    task: { type: Object as PropType<KnowledgeTaskItem | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<KnowledgeTaskItem | null>(null);

    const title = computed(() => TASK_TYPE_LABEL[detail.value?.taskType || ''] || detail.value?.taskType || '任务详情');

    const load = async () => {
      if (!props.task?.id) return;
      loading.value = true;
      try {
        detail.value = await getTaskDetailApi(props.task.id);
      } catch {
        /* 详情失败时保留列表行数据 */
      } finally {
        loading.value = false;
      }
    };

    // 弹框打开才取详情：列表行只带摘要，payload / lastError 以详情接口为准
    watch(
      () => [props.modelValue, props.task?.id] as const,
      ([visible]) => {
        if (!visible) return;
        detail.value = props.task;
        void load();
      },
    );

    const copyValue = async (value: string, label: string) => {
      const copied = await copyText(value);
      if (copied) ElMessage.success(`${label}已复制`);
      else ElMessage.warning('复制失败，请手动选择');
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="820px"
        contentHeight="70vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-1.5 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{title.value}</span>
                {detail.value ? (
                  <ElTag size="small" type={TASK_STATUS_TAG[detail.value.status] || 'info'}>
                    {TASK_STATUS_LABEL[detail.value.status] || detail.value.status}
                  </ElTag>
                ) : null}
              </div>
              {detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-foreground-secondary">
                  <span class={codeChipClass}>{detail.value.id}</span>
                  {detail.value.bizId ? <span>业务 {detail.value.bizId}</span> : null}
                  <span>{detail.value.createdAt || '—'}</span>
                </div>
              ) : null}
            </div>
          ),
          default: () => (
            <div v-loading={loading.value} class="flex min-h-[300px] flex-col gap-5">
              {detail.value ? (
                <>
                  <DetailStatGrid
                    items={[
                      {
                        label: '进度',
                        value: `${detail.value.status === 'succeeded' ? 100 : detail.value.progress}%`,
                      },
                      {
                        label: '尝试次数',
                        value: detail.value.maxAttempts
                          ? `${detail.value.attempts}/${detail.value.maxAttempts}`
                          : detail.value.attempts,
                      },
                      {
                        label: '阶段',
                        value: TASK_STAGE_LABEL[detail.value.stage] || detail.value.stage || '—',
                      },
                      { label: '优先级', value: detail.value.priority },
                    ]}
                  />

                  {detail.value.lastError ? (
                    <div class="rounded-base border border-danger/30 bg-danger/5 px-3.5 py-3">
                      <div class="mb-1 text-[13px] font-semibold text-danger">最近一次失败</div>
                      <div class="whitespace-pre-wrap wrap-break-word text-[12px] leading-5 text-foreground">
                        {detail.value.lastError}
                      </div>
                    </div>
                  ) : null}

                  <section class="flex flex-col gap-2">
                    <span class={sectionTitleClass}>基本信息</span>
                    <DetailInfoGrid
                      items={[
                        {
                          label: '任务 ID',
                          value: (
                            <DetailCopyValue
                              value={detail.value.id}
                              onCopy={(value: string) => copyValue(value, '任务 ID')}
                            />
                          ),
                        },
                        {
                          label: '业务 ID',
                          value: (
                            <DetailCopyValue
                              value={detail.value.bizId}
                              onCopy={(value: string) => copyValue(value, '业务 ID')}
                            />
                          ),
                        },
                        { label: '任务类型', value: TASK_TYPE_LABEL[detail.value.taskType] || detail.value.taskType },
                        { label: '模块', value: detail.value.moduleId || '—' },
                        { label: '操作人', value: detail.value.operator || detail.value.createdBy || '—' },
                        { label: '取消请求', value: detail.value.cancelRequested ? '已请求取消' : '—' },
                        { label: '创建时间', value: detail.value.createdAt || '—' },
                        { label: '更新时间', value: detail.value.updatedAt || '—' },
                        { label: '完成时间', value: detail.value.finishedAt || '—' },
                      ]}
                    />
                  </section>

                  <section class="flex flex-col gap-2.5">
                    <span class={sectionTitleClass}>任务入参</span>
                    <pre class={detailPreClass}>{prettyJson(detail.value.payload)}</pre>
                  </section>
                </>
              ) : !loading.value ? (
                <div class="flex flex-1 items-center justify-center">
                  <EmptyState description="任务不存在或已被清理" hint="请返回列表刷新后再试" />
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end">
              <Button loading={loading.value} onClick={load}>
                <RefreshCw />
                刷新
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
