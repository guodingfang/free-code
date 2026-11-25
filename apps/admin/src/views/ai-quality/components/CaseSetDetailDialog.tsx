import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import type { AiEvalApi } from '@/api';
import { cn } from '@/utils/cn';
import { countAssertions, expectGroups, expectLimits } from '../caseAssertions';

const sectionTitleClass = 'text-[13px] font-semibold leading-5 text-foreground-emphasis';
const promptClass =
  'rounded-base bg-background-subtle/50 px-2.5 py-2 text-[12px] leading-5 text-foreground whitespace-pre-wrap wrap-break-word';
const chipClass = 'rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary';
const gapItemClass = 'flex gap-1.5 text-[11.5px] leading-4.5 text-foreground-secondary';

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
                    <span class={chipClass}>{sample.category || '—'}</span>
                    <span class={chipClass}>{sample.scene || '—'}</span>
                    <span class={cn(chipClass, 'font-sans')}>共 {assertionCount.value} 条断言</span>
                    {sample.moduleId ? <span class={cn(chipClass, 'font-sans')}>模块 {sample.moduleId}</span> : null}
                  </div>

                  <div class="flex flex-col gap-1.5">
                    <span class={sectionTitleClass}>需求原文</span>
                    <div class={promptClass}>{sample.prompt || '—'}</div>
                    <span class="text-[11px] leading-4 text-foreground-disabled">
                      评测就是拿这段原文去生成，再用下面的断言判定过没过。
                    </span>
                  </div>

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
