import { computed, defineComponent, PropType } from 'vue';
import TriangleAlert from '~icons/lucide/triangle-alert';
import { Button, Dialog } from '@free-code/ui';
import type { AiEvalApi } from '@/api';
import { cn } from '@/utils/cn';
import { countAssertions, expectGroups, expectLimits, retiredKeysOf } from '../caseAssertions';

const sectionTitleClass = 'text-[13px] font-semibold leading-5 text-foreground-emphasis';
const promptClass =
  'rounded-base bg-background-subtle/50 px-2.5 py-2 text-[12px] leading-5 text-foreground whitespace-pre-wrap wrap-break-word';
const chipClass = 'rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary';

/** 一条用例的完整断言 —— 这是「评测到底在测什么」的答案 */
export default defineComponent({
  name: 'AiQualityCaseSetDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    sample: { type: Object as PropType<AiEvalApi.EvalCaseSample | null>, default: null },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const groups = computed(() => (props.sample ? expectGroups(props.sample.expect) : []));
    const limits = computed(() => (props.sample ? expectLimits(props.sample.expect) : []));
    const assertionCount = computed(() => (props.sample ? countAssertions(props.sample.expect) : 0));
    /** 已退役的键：写了不报错，但不产生检查项 —— 必须显性提示，否则是假断言 */
    const retired = computed(() =>
      props.sample ? retiredKeysOf({ ...props.sample.expect, ...props.sample.unknownExpectKeys }) : [],
    );

    /** 有 why 的断言单独列出：它是「为什么这么要求」的唯一来源 */
    const notes = computed(() =>
      props.sample
        ? Object.entries(props.sample.expectNotes).filter(([, text]) => Boolean(text))
        : ([] as Array<[string, string]>),
    );

    return () => {
      const sample = props.sample;
      return (
        <Dialog
          modelValue={props.modelValue}
          title={sample ? `${sample.id} · ${sample.name}` : '用例详情'}
          width="720px"
          contentHeight="72vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () =>
              sample ? (
                <div class="flex flex-col gap-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class={cn(
                        'rounded px-1.5 py-px text-[10.5px] font-medium leading-4',
                        sample.source === 'sample'
                          ? 'bg-primary/10 text-primary'
                          : 'bg-background-active text-foreground-secondary',
                      )}
                      title={
                        sample.source === 'sample'
                          ? '从真实协作样本派生：断言来自「AI 初稿 vs 人改完的最终版」'
                          : '人手登记：没有 AI 初稿，只能派生正向断言'
                      }
                    >
                      {sample.source === 'sample' ? '样本派生' : '手工登记'}
                    </span>
                    <span class={chipClass}>{sample.category || '—'}</span>
                    <span class={chipClass}>{sample.scene || '—'}</span>
                    <span class={cn(chipClass, 'font-sans')}>共 {assertionCount.value} 条断言</span>
                    {sample.status === 'disabled' ? (
                      <span class="rounded bg-background-active px-1.5 py-px text-[10.5px] leading-4 text-foreground-disabled">
                        已禁用（不参与评测）
                      </span>
                    ) : null}
                  </div>

                  {/* provenance：这题从哪来的 */}
                  {sample.provenance.sampleId || sample.provenance.candidateId ? (
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-foreground-disabled">
                      {sample.provenance.sampleId ? (
                        <span>
                          来自样本 <span class="font-mono text-foreground-secondary">{sample.provenance.sampleId}</span>
                        </span>
                      ) : null}
                      {sample.provenance.candidateId ? (
                        <span>
                          来自候选{' '}
                          <span class="font-mono text-foreground-secondary">{sample.provenance.candidateId}</span>
                        </span>
                      ) : null}
                      {sample.createdAt ? <span>建于 {sample.createdAt}</span> : null}
                    </div>
                  ) : null}

                  <div class="flex flex-col gap-1.5">
                    <span class={sectionTitleClass}>需求原文</span>
                    <div class={promptClass}>{sample.prompt || '—'}</div>
                    <span class="text-[11px] leading-4 text-foreground-disabled">
                      评测就是拿这段原文去生成，再用下面的断言判定过没过。
                    </span>
                  </div>

                  {retired.value.length ? (
                    <p class="m-0 flex items-start gap-1.5 rounded-base border border-warning/30 bg-warning/[0.08] px-2.5 py-2 text-[11px] leading-4 text-warning">
                      <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                      含已退役键 {retired.value.join('、')}：写了不报错，但不产生任何检查项（等于假断言）。
                    </p>
                  ) : null}

                  {limits.value.length ? (
                    <div class="flex flex-col gap-1.5">
                      <span class={sectionTitleClass}>数值门槛</span>
                      <div class="flex flex-wrap gap-1.5">
                        {limits.value.map((item) => (
                          <span
                            key={item.label}
                            class="inline-flex items-center gap-1 rounded-base border border-border-light px-2 py-1 text-[11px] leading-4 text-foreground-secondary"
                          >
                            {item.label}
                            <span class="font-semibold tabular-nums text-foreground-emphasis">{item.value}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {groups.value.map((group) => (
                    <div key={group.key} class="flex flex-col gap-1.5">
                      <span class={sectionTitleClass}>
                        {group.label}
                        <span class="ml-1 text-[11px] font-normal text-foreground-disabled">
                          {group.values.length} 项
                        </span>
                      </span>
                      <div class="flex flex-wrap gap-1">
                        {group.values.map((value) => (
                          <span key={value} class={chipClass}>
                            {value}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}

                  {notes.value.length ? (
                    <div class="flex flex-col gap-1.5">
                      <span class={sectionTitleClass}>每条断言为什么这么要求</span>
                      <div class="flex flex-col gap-1">
                        {notes.value.map(([key, text]) => (
                          <span
                            key={key}
                            class="flex items-start gap-1.5 text-[11.5px] leading-4.5 text-foreground-secondary"
                          >
                            <span class={cn(chipClass, 'shrink-0')}>{key}</span>
                            <span class="min-w-0 flex-1">{text}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null,
            footer: () => (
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
