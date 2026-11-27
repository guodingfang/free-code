import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import CircleCheck from '~icons/lucide/circle-check';
import CircleMinus from '~icons/lucide/circle-minus';
import Eye from '~icons/lucide/eye';
import Info from '~icons/lucide/info';
import ShieldCheck from '~icons/lucide/shield-check';
import XCircle from '~icons/lucide/x-circle';
import { Dialog } from '@free-code/ui';
import type { AiEvalApi } from '@/api';
import { cn } from '@/utils/cn';
import ConceptHint from './ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import { factLabelClass, factListClass, factMonoClass, factRowClass, factValueClass } from '../styles';

/**
 * 渲染结论的展示口径。
 *
 * `not_run` 与 `null` 都归为「未验证」：前者是本次没开渲染（struct 模式），
 * 后者是迁移前的老 run。**两者都不能显示成失败** —— 没测过和测坏了处理方式完全不同。
 */
type RenderTone = 'passed' | 'failed' | 'inconclusive' | 'unknown';

const RENDER_LABEL: Record<RenderTone, { text: string; tag: 'success' | 'danger' | 'warning' | 'info' }> = {
  passed: { text: '渲染通过', tag: 'success' },
  failed: { text: '渲染失败', tag: 'danger' },
  inconclusive: { text: '渲染无结论', tag: 'warning' },
  unknown: { text: '未验证渲染', tag: 'info' },
};

function renderToneOf(status: AiEvalApi.RenderStatus | null): RenderTone {
  if (status === 'passed') return 'passed';
  if (status === 'failed') return 'failed';
  if (status === 'inconclusive') return 'inconclusive';
  return 'unknown';
}

/**
 * 单条用例的可用性明细。
 *
 * 成败只看 `usable`；`failed` 里混着观察项（接口 / 字段名），直接当失败项渲染
 * 会出现「可用=true 但失败 2 项」的自相矛盾。硬失败项直接取 `failedHardChecks`。
 */
export default defineComponent({
  name: 'AiQualityRegressionCaseDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    detail: { type: Object as PropType<AiEvalApi.RegressionCase | null>, default: null },
    runId: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const observations = computed(() => props.detail?.observations ?? []);
    const observationSet = computed(() => new Set(observations.value));
    /** 硬失败：去掉观察项之后剩下的才是「真的没达标」 */
    const hardFailures = computed(() => (props.detail?.failed ?? []).filter((item) => !observationSet.value.has(item)));
    const renderTone = computed(() => renderToneOf(props.detail?.renderStatus ?? null));

    return () => {
      const detail = props.detail;
      return (
        <Dialog
          modelValue={props.modelValue}
          title="用例可用性"
          width="640px"
          contentHeight="70vh"
          appendToBody
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () =>
              detail ? (
                <div class="flex flex-col gap-4">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono text-[12px] font-medium text-foreground-emphasis">{detail.id}</span>
                    <ElTag size="small" type={detail.usable ? 'success' : 'danger'}>
                      {detail.usable ? '可用' : '不可用'}
                    </ElTag>
                    <ElTag size="small" type={detail.schemaValid ? 'success' : 'danger'} effect="plain">
                      {detail.schemaValid ? '结构通过' : '结构未通过'}
                    </ElTag>
                    <ElTag size="small" type={RENDER_LABEL[renderTone.value].tag} effect="plain">
                      {RENDER_LABEL[renderTone.value].text}
                    </ElTag>
                    <span class="flex-1" />
                    <span class="font-mono text-[10.5px] text-foreground-disabled">{props.runId}</span>
                  </div>

                  <dl class={factListClass}>
                    <div class={factRowClass}>
                      <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                        可用
                        <ConceptHint content={CONCEPT_HELP.usableRate} />
                      </dt>
                      <dd class={factValueClass}>
                        {detail.usable ? '是' : '否'}
                        {!detail.usable && hardFailures.value.length === 0 ? '（无硬失败项，渲染未得出结论）' : ''}
                      </dd>
                    </div>
                    <div class={factRowClass}>
                      <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                        结构校验
                        <ConceptHint content={CONCEPT_HELP.structureRateEval} />
                      </dt>
                      <dd class={factValueClass}>{detail.schemaValid ? '通过' : '未通过'}</dd>
                    </div>
                    <div class={factRowClass}>
                      <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                        渲染结论
                        <ConceptHint content={CONCEPT_HELP.renderStatus} />
                      </dt>
                      <dd class={factValueClass}>{RENDER_LABEL[renderTone.value].text}</dd>
                    </div>
                  </dl>

                  {/* 硬失败：真的没达标的检查项 */}
                  <section class="flex flex-col gap-2">
                    <span class="flex items-center gap-1 text-[12px] font-medium leading-5 text-foreground-emphasis">
                      {hardFailures.value.length > 0 ? (
                        <CircleAlert class="size-3.5 text-danger" />
                      ) : (
                        <CircleCheck class="size-3.5 text-success" />
                      )}
                      硬失败项
                    </span>
                    {hardFailures.value.length > 0 ? (
                      <ul class="m-0 flex list-none flex-col gap-1 p-0">
                        {hardFailures.value.map((item) => (
                          <li
                            key={item}
                            class="flex items-start gap-1.5 rounded-base border border-danger/20 bg-danger/5 px-2.5 py-1.5 font-mono text-[11px] leading-4 text-danger"
                          >
                            <XCircle class="mt-0.5 size-3 shrink-0" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p class="m-0 text-[11.5px] leading-4 text-foreground-secondary">
                        没有硬失败项。若整体不可用，通常是渲染没能得出结论（评测环境缺少业务后端）。
                      </p>
                    )}
                  </section>

                  {/* 观察项：不影响成败，折叠收起 */}
                  <section class="flex flex-col gap-2">
                    <span class="flex items-center gap-1 text-[12px] font-medium leading-5 text-foreground-emphasis">
                      <Eye class="size-3.5 text-foreground-disabled" />
                      观察项（不影响成败）
                      <span class="text-[11px] font-normal text-foreground-disabled">{observations.value.length}</span>
                      <ConceptHint content={CONCEPT_HELP.observations} />
                    </span>
                    {observations.value.length > 0 ? (
                      <details class="group rounded-base border border-border-light bg-background-subtle/40 px-2.5 py-1.5">
                        <summary class="cursor-pointer list-none text-[11.5px] leading-4 text-foreground-secondary select-none">
                          展开查看组件选型 / 接口 / 字段名
                        </summary>
                        <ul class="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
                          {observations.value.map((item) => (
                            <li
                              key={item}
                              class="flex items-start gap-1.5 font-mono text-[11px] leading-4 text-foreground-secondary"
                            >
                              <CircleMinus class="mt-0.5 size-3 shrink-0 text-foreground-disabled" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      <p class="m-0 text-[11.5px] leading-4 text-foreground-disabled">本条用例没有观察项。</p>
                    )}
                  </section>

                  <div class="flex items-start gap-1.5 rounded-base border border-border-light px-3 py-2 text-[11px] leading-4 text-foreground-secondary">
                    <Info class="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>
                      接口路径与字段名属于观察项：模型换个等价写法不影响页面可用性，所以不计入成败。 只有
                      <ShieldCheck class="mx-0.5 inline size-3 align-text-bottom" />
                      结构 / 数据来源 / 真渲染这类检查才决定「可用」。
                    </span>
                  </div>
                </div>
              ) : null,
          }}
        </Dialog>
      );
    };
  },
});
