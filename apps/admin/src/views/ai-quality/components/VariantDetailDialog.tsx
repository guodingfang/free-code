import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import { Button, Dialog } from '@free-code/ui';
import { decideVariantApi, type VariantDetail, type VariantStatus } from '@/api';
import { cn } from '@/utils/cn';
import VariantAbPanel from './VariantAbPanel';
import {
  VARIANT_STATUS_LABEL,
  VARIANT_STATUS_TAG,
  variantDecisionConflict,
  variantDeltaText,
  variantMetricRows,
} from '../variant';
import {
  hintLineClass,
  inlineNoticeClass,
  metricCellClass,
  metricGridClass,
  metricLabelClass,
  metricValueClass,
  variantContentClass,
} from '../styles';

/**
 * 变体详情：A/B 验证 + 人工裁决。
 *
 * 「标记测试中」只改一个字符串、不触发任何生成，用户以为测了其实什么都没发生；
 * 所以主操作改成**发起 A/B**（后端 `runs/start` 的 `mode: 'ab'`，跑基线臂 + 候选臂两轮）。
 * 人工裁决保留，但要写清 `采纳` 会**立即注入所有生产生成**。
 */
export default defineComponent({
  name: 'AiQualityVariantDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    detail: { type: Object as PropType<VariantDetail | null>, default: null },
    canOperate: { type: Boolean, default: false },
    status: { type: String as PropType<VariantStatus>, default: 'draft' },
  },
  emits: ['update:modelValue', 'decided', 'abFinished'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const act = async (action: 'adopt' | 'reject' | 'retire') => {
      const detail = props.detail;
      if (!detail || submitting.value) return;
      const label =
        action === 'adopt'
          ? '采纳（会立即注入所有生产生成）'
          : action === 'reject'
            ? '淘汰（行为保持基线）'
            : '下架（不再注入）';
      try {
        await ElMessageBox.confirm(`确定要${label}这条变体吗？`, '人工裁决', {
          type: 'warning',
          confirmButtonText: '确定',
          cancelButtonText: '取消',
        });
      } catch {
        return;
      }
      submitting.value = true;
      try {
        const updated = await decideVariantApi({ id: detail.id, action });
        if (updated) {
          ElMessage.success('已记录裁决');
          emit('decided', updated);
          emit('update:modelValue', false);
        }
      } finally {
        submitting.value = false;
      }
    };

    const metricRows = () => variantMetricRows(props.detail);
    const delta = computed(() => props.detail?.delta ?? null);

    return () => {
      const detail = props.detail;
      return (
        <Dialog
          modelValue={props.modelValue}
          title="变体详情"
          width="680px"
          contentHeight="70vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () =>
              detail ? (
                <div class="flex flex-col gap-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono text-[11px] text-foreground-secondary">{detail.id}</span>
                    <span class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary">
                      {detail.scope}
                    </span>
                    <span
                      class={cn(
                        'rounded px-1.5 py-px text-[10.5px]',
                        VARIANT_STATUS_TAG[detail.status] ?? 'bg-background-subtle text-foreground-secondary',
                      )}
                    >
                      {VARIANT_STATUS_LABEL[detail.status] ?? detail.status}
                    </span>
                  </div>

                  <div class="flex flex-col gap-2">
                    <span class={metricLabelClass}>变体正文</span>
                    <div class={variantContentClass}>{detail.content}</div>
                  </div>

                  <div class="flex flex-col gap-2">
                    <span class={metricLabelClass}>提出理由</span>
                    <span class="text-[12px] leading-5 text-foreground">{detail.reason || '—'}</span>
                  </div>

                  {/* A/B 自带轮询与用例数探测，单独成组件 */}
                  <VariantAbPanel
                    variantId={detail.id}
                    canOperate={props.canOperate}
                    onFinished={() => emit('abFinished')}
                  />

                  <div class="flex flex-col gap-2">
                    <span class={metricLabelClass}>指标对照</span>
                    {metricRows().length ? (
                      <div class={metricGridClass}>
                        {metricRows().map((row) => (
                          <div key={row.key} class={metricCellClass}>
                            <span class={metricLabelClass}>{row.label}</span>
                            <span class={metricValueClass}>
                              {row.baseline}
                              <span class="mx-1 text-[11px] font-normal text-foreground-disabled">→</span>
                              {row.candidate}
                            </span>
                            <span class={hintLineClass}>差值 {row.delta}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div class={inlineNoticeClass}>
                        还没有 A/B 数据。点上面的「发起 A/B」跑一次两臂对比，跑完这里会出现基线 / 候选的指标对照。
                      </div>
                    )}
                    {delta.value ? (
                      <p class="text-[11px] leading-4 text-foreground-secondary">
                        结论：{variantDeltaText(delta.value)}
                        <span class="ml-1 text-foreground-disabled">（正数=候选更好；任一项变差即淘汰）</span>
                      </p>
                    ) : null}
                    {variantDecisionConflict(detail.status, delta.value) ? (
                      <p class="m-0 flex items-start gap-1.5 text-[11px] leading-4 text-warning">
                        <CircleAlert class="mt-0.5 size-3 shrink-0" />
                        {variantDecisionConflict(detail.status, delta.value)}
                      </p>
                    ) : null}
                  </div>

                  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] leading-4 text-foreground-secondary">
                    <span>版本 v{detail.version}</span>
                    <span>裁决人 {detail.decidedBy || '—'}</span>
                    <span>创建 {detail.createdAt || '—'}</span>
                    {detail.decidedAt ? <span>裁决 {detail.decidedAt}</span> : null}
                    {detail.lastEvaluatedAt ? <span>上次验证 {detail.lastEvaluatedAt}</span> : null}
                  </div>
                </div>
              ) : null,
            footer: () =>
              props.canOperate ? (
                <div class="flex flex-wrap items-center justify-end gap-2">
                  <Button disabled={submitting.value} onClick={() => void act('retire')}>
                    下架
                  </Button>
                  <Button disabled={submitting.value} onClick={() => void act('reject')}>
                    淘汰
                  </Button>
                  <Button
                    type="primary"
                    loading={submitting.value}
                    title="采纳会立即注入所有生产生成"
                    onClick={() => void act('adopt')}
                  >
                    直接采纳
                  </Button>
                </div>
              ) : (
                <div class="flex items-center justify-end">
                  <Button onClick={() => emit('update:modelValue', false)}>关闭</Button>
                </div>
              ),
          }}
        </Dialog>
      );
    };
  },
});
