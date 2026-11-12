import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { AiEvalApi } from '@/api';
import ShieldCheck from '~icons/lucide/shield-check';
import ShieldAlert from '~icons/lucide/shield-alert';
import { cn } from '@/utils/cn';
import ConceptHint from './ConceptHint';
import PanelCard from './PanelCard';
import { CONCEPT_HELP } from '../concepts';
import { formatScore } from '../utils';
import {
  factLabelClass,
  factListClass,
  factMonoClass,
  factRowClass,
  factValueClass,
  gateBannerClass,
  gateDescClass,
  gateIconClass,
  gateTitleClass,
} from '../styles';

/**
 * 基线概况：门槛结论 + 计数事实；数据全部来自 latest 汇总，不额外发请求。
 */
export default defineComponent({
  name: 'AiQualityBaselinePanel',
  props: {
    latest: { type: Object as PropType<AiEvalApi.DriftRunLatest>, required: true },
  },
  setup(props) {
    const gatePassed = computed(() => Boolean(props.latest.gatePassed));

    return () => (
      <PanelCard
        title="基线概况"
        titleHint={CONCEPT_HELP.baseline}
        desc={[props.latest.runId, props.latest.generatedAt].filter(Boolean).join(' · ')}
        icon={ShieldCheck}
      >
        {{
          default: () => (
            <>
              <div
                class={cn(
                  gateBannerClass,
                  gatePassed.value ? 'border-success/30 bg-success/5' : 'border-danger/30 bg-danger/5',
                )}
              >
                <span
                  class={cn(
                    gateIconClass,
                    gatePassed.value ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger',
                  )}
                >
                  {gatePassed.value ? <ShieldCheck class="size-4.5" /> : <ShieldAlert class="size-4.5" />}
                </span>
                <div class="min-w-0">
                  <div
                    class={cn(
                      gateTitleClass,
                      'flex items-center gap-1',
                      gatePassed.value ? 'text-success' : 'text-danger',
                    )}
                  >
                    <span>{gatePassed.value ? '门槛通过' : '门槛未通过'}</span>
                    <ConceptHint content={CONCEPT_HELP.gate} />
                  </div>
                  <div class={gateDescClass}>
                    {gatePassed.value
                      ? '本次基线没有超出预期的破坏性漂移'
                      : `存在 ${props.latest.breaking} 项破坏性变更，需要复核生成链路`}
                  </div>
                </div>
              </div>

              <dl class={factListClass}>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    稳定用例
                    <ConceptHint content={CONCEPT_HELP.stableCases} />
                  </dt>
                  <dd class={factValueClass}>
                    {props.latest.stable} / {props.latest.totalCases}
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    破坏性变更
                    <ConceptHint content={CONCEPT_HELP.breaking} />
                  </dt>
                  <dd class={factValueClass}>
                    {props.latest.breaking}
                    <span class="ml-1.5 inline-flex items-center gap-1 text-[11px] font-normal text-foreground-secondary">
                      已知 {props.latest.knownBreaking}
                      <ConceptHint content={CONCEPT_HELP.knownBreaking} />
                    </span>
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    告警用例
                    <ConceptHint content={CONCEPT_HELP.warningCases} />
                  </dt>
                  <dd class={factValueClass}>{props.latest.warningCases}</dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    平均漂移分
                    <ConceptHint content={CONCEPT_HELP.driftScore} />
                  </dt>
                  <dd class={factValueClass}>{formatScore(props.latest.avgDriftScore)}</dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    基线 ID
                    <ConceptHint content={CONCEPT_HELP.baseline} />
                  </dt>
                  <dd class={factMonoClass} title={props.latest.runId}>
                    {props.latest.runId || '—'}
                  </dd>
                </div>
              </dl>
            </>
          ),
        }}
      </PanelCard>
    );
  },
});
