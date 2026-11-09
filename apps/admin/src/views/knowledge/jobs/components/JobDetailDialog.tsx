import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElMessage, ElTag } from 'element-plus';
import CopyIcon from '~icons/lucide/copy';
import RefreshCw from '~icons/lucide/refresh-cw';
import { Button, Dialog, copyText } from '@free-code/ui';
import { getJobDetailApi, type JobItem } from '@/api';
import { codeChipClass } from '@/style/detail-layout';
import { cn } from '@/utils/cn';
import { JOB_STAGE_LABEL, JOB_STATUS_LABEL, JOB_STATUS_TAG, JOB_TYPE_LABEL } from '../../constants';
import {
  copyIconButtonClass,
  detailInfoGridClass,
  detailInfoItemClass,
  detailInfoLabelClass,
  detailInfoValueClass,
  detailPreClass,
  detailStatClass,
  detailStatGridClass,
  detailStatLabelClass,
  detailStatValueClass,
  monoTruncateClass,
  mutedClass,
  sectionHintClass,
  sectionTitleClass,
  segmentGroupClass,
  segmentItemActiveClass,
  segmentItemClass,
  segmentItemIdleClass,
} from '../../styles';
import { formatDuration } from '../utils';

type RefTab = 'input' | 'output';

/** 引用字段是 JSON 字符串时格式化，解析失败就原样展示 */
function prettyJson(value?: string | null): string {
  if (!value) return '—';
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export default defineComponent({
  name: 'JobDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    job: { type: Object as PropType<JobItem | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<JobItem | null>(null);
    const refTab = ref<RefTab>('input');

    const title = computed(() => JOB_TYPE_LABEL[detail.value?.jobType || ''] || '任务详情');
    const statusLabel = computed(() => JOB_STATUS_LABEL[detail.value?.status || ''] || detail.value?.status || '—');

    const load = async () => {
      if (!props.job?.id) return;
      loading.value = true;
      try {
        detail.value = await getJobDetailApi(props.job.id);
      } catch {
        /* 详情失败时保留列表行数据 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.job?.id] as const,
      ([visible]) => {
        if (!visible || !props.job?.id) return;
        refTab.value = 'input';
        detail.value = props.job;
        load();
      },
    );

    const copyValue = async (value: string, label: string) => {
      const copied = await copyText(value);
      if (copied) ElMessage.success(`${label}已复制`);
      else ElMessage.warning('复制失败，请手动选择');
    };

    const renderCopyable = (value?: string | null, label = '内容') => (
      <span class="inline-flex min-w-0 max-w-full items-center gap-1">
        <span class={monoTruncateClass} title={value || ''}>
          {value || '—'}
        </span>
        {value ? (
          <button type="button" class={copyIconButtonClass} title="复制" onClick={() => copyValue(value, label)}>
            <CopyIcon />
          </button>
        ) : null}
      </span>
    );

    const renderInfo = (label: string, value: any) => (
      <div class={detailInfoItemClass}>
        <span class={detailInfoLabelClass}>{label}</span>
        <div class={detailInfoValueClass}>{value}</div>
      </div>
    );

    const renderStat = (label: string, value: any) => (
      <div class={detailStatClass}>
        <span class={detailStatLabelClass}>{label}</span>
        <span class={detailStatValueClass} title={typeof value === 'string' ? value : undefined}>
          {value}
        </span>
      </div>
    );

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
                  <ElTag size="small" type={JOB_STATUS_TAG[detail.value.status] || 'info'}>
                    {statusLabel.value}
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
                  <div class={detailStatGridClass}>
                    {renderStat('耗时', formatDuration(detail.value.latencyMs))}
                    {renderStat('尝试次数', detail.value.attempts ?? 0)}
                    {renderStat('Token 输入', detail.value.tokenIn ?? 0)}
                    {renderStat('Token 输出', detail.value.tokenOut ?? 0)}
                  </div>

                  {detail.value.errorCode || detail.value.errorMessage ? (
                    <div class="rounded-base border border-danger/30 bg-danger/5 px-3.5 py-3">
                      <div class="mb-1 text-[13px] font-semibold text-danger">
                        {detail.value.errorCode || '执行失败'}
                      </div>
                      <div class="whitespace-pre-wrap wrap-break-word text-[12px] leading-5 text-foreground">
                        {detail.value.errorMessage || '—'}
                      </div>
                    </div>
                  ) : null}

                  <section class="flex flex-col gap-2">
                    <span class={sectionTitleClass}>基本信息</span>
                    <div class={detailInfoGridClass}>
                      {renderInfo('任务 ID', renderCopyable(detail.value.id, '任务 ID'))}
                      {renderInfo('业务 ID', renderCopyable(detail.value.bizId, '业务 ID'))}
                      {renderInfo('阶段', JOB_STAGE_LABEL[detail.value.stage] || detail.value.stage || '—')}
                      {renderInfo('操作人', detail.value.username || detail.value.userId || '—')}
                      {renderInfo('模块', detail.value.moduleId || '—')}
                      {renderInfo('页面 ID', renderCopyable(detail.value.pageId, '页面 ID'))}
                      {renderInfo('开始时间', detail.value.startedAt || '—')}
                      {renderInfo('结束时间', detail.value.finishedAt || '—')}
                      {renderInfo('创建时间', detail.value.createdAt || '—')}
                    </div>
                  </section>

                  <section class="flex flex-col gap-2.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class={sectionTitleClass}>引用数据</span>
                      <span class={sectionHintClass}>任务入参与产物引用，JSON 会格式化展示</span>
                      <span class="flex-1" />
                      <div class={segmentGroupClass}>
                        {(
                          [
                            { key: 'input', label: '输入引用' },
                            { key: 'output', label: '输出引用' },
                          ] as Array<{ key: RefTab; label: string }>
                        ).map((tab) => (
                          <button
                            type="button"
                            key={tab.key}
                            class={cn(
                              segmentItemClass,
                              refTab.value === tab.key ? segmentItemActiveClass : segmentItemIdleClass,
                            )}
                            onClick={() => {
                              refTab.value = tab.key;
                            }}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <pre class={detailPreClass}>
                      {prettyJson(refTab.value === 'input' ? detail.value.inputRef : detail.value.outputRef)}
                    </pre>
                  </section>
                </>
              ) : !loading.value ? (
                <div class="flex flex-1 items-center justify-center">
                  <ElEmpty description="任务不存在" />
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
