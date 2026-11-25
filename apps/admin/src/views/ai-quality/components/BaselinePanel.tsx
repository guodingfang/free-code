import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { AiEvalApi } from '@/api';
import ShieldCheck from '~icons/lucide/shield-check';
import ShieldAlert from '~icons/lucide/shield-alert';
import { cn } from '@/utils/cn';
import ConceptHint from './ConceptHint';
import PanelCard from './PanelCard';
import { CONCEPT_HELP } from '../concepts';
import { toRunTimeLabel } from '../runLabel';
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
    /** 没跑漂移时 stable / breaking / avgDriftScore 恒为 0，展示成「零变更」会误导 */
    const driftMissing = computed(() => props.latest.driftMissing === true);

    const gateTone = computed(() => {
      if (driftMissing.value) {
        return {
          icon: 'border-border-light bg-background-subtle',
          title: 'text-foreground-secondary',
          iconClass: 'text-foreground-secondary',
          titleText: '未跑漂移',
          desc: '本次评测没有基线可对比，漂移相关指标未参与判定',
        };
      }
      return gatePassed.value
        ? {
            icon: 'border-success/30 bg-success/5',
            title: 'text-success',
            iconClass: 'bg-success/10 text-success',
            titleText: '门槛通过',
            desc: '本次基线没有超出预期的破坏性漂移',
          }
        : {
            icon: 'border-danger/30 bg-danger/5',
            title: 'text-danger',
            iconClass: 'bg-danger/10 text-danger',
            titleText: '门槛未通过',
            desc: `存在 ${props.latest.breaking} 项破坏性变更，需要复核生成链路`,
          };
    });

    return () => (
      <PanelCard
        title="基线概况"
        titleHint={CONCEPT_HELP.baseline}
        desc={[
          props.latest.runId,
          toRunTimeLabel(props.latest.generatedAt),
          props.latest.source === 'mongo' ? '已入库' : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        icon={ShieldCheck}
      >
        {{
          default: () => (
            <>
              <div class={cn(gateBannerClass, gateTone.value.icon)}>
                <span class={cn(gateIconClass, gateTone.value.iconClass)}>
                  {driftMissing.value || gatePassed.value ? (
                    <ShieldCheck class="size-4.5" />
                  ) : (
                    <ShieldAlert class="size-4.5" />
                  )}
                </span>
                <div class="min-w-0">
                  <div class={cn(gateTitleClass, 'flex items-center gap-1', gateTone.value.title)}>
                    <span>{gateTone.value.titleText}</span>
                    <ConceptHint content={CONCEPT_HELP.gate} />
                  </div>
                  <div class={gateDescClass}>{gateTone.value.desc}</div>
                </div>
              </div>

              <dl class={factListClass}>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    稳定用例
                    <ConceptHint content={CONCEPT_HELP.stableCases} />
                  </dt>
                  <dd class={factValueClass}>
                    {/* 分母与指标卡一致：参与漂移比较的用例数，缺值回退总用例数 */}
                    {driftMissing.value
                      ? '—'
                      : `${props.latest.stable} / ${props.latest.driftCases ?? props.latest.totalCases}`}
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    破坏性变更
                    <ConceptHint content={CONCEPT_HELP.breaking} />
                  </dt>
                  <dd class={factValueClass}>
                    {driftMissing.value ? '—' : props.latest.breaking}
                    {driftMissing.value ? null : (
                      <span class="ml-1.5 inline-flex items-center gap-1 text-[11px] font-normal text-foreground-secondary">
                        已知 {props.latest.knownBreaking}
                        <ConceptHint content={CONCEPT_HELP.knownBreaking} />
                      </span>
                    )}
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
                  <dd class={factValueClass}>
                    {driftMissing.value ? '未跑漂移' : formatScore(props.latest.avgDriftScore)}
                  </dd>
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
