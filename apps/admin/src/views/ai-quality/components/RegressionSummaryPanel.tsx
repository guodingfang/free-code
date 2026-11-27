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
import { toPercent } from '../utils';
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
 * 回归概况：这次比上次是进步还是退步。
 *
 * 门槛（gatePassed）随漂移一起废弃，结论改看 `regressed` 是否为空 ——
 * 「有退步用例」就是需要人看的那件事，不需要再套一个阈值判定。
 */
export default defineComponent({
  name: 'AiQualityRegressionSummaryPanel',
  props: {
    data: { type: Object as PropType<AiEvalApi.RegressionLatest>, required: true },
  },
  setup(props) {
    const latest = computed(() => props.data.latest);
    /** 口径不同或任一侧没数据时 delta 为 null：不画差值，避免把不可比的两个数相减 */
    /** 口径不同、用例集不同、或任一侧没数据时都不画差值：这些情况下相减没有意义 */
    const comparable = computed(
      () => props.data.delta != null && !props.data.crossMetricVersion && !props.data.partialComparison,
    );

    /** 两次用例集不一致：0 条退步不能读成健康，结论要换成「无法比较」 */
    const uncomparable = computed(() => props.data.partialComparison);

    const tone = computed(() => {
      if (props.data.crossMetricVersion) {
        return {
          banner: 'border-border-light bg-background-subtle',
          iconClass: 'bg-background-active text-foreground-secondary',
          titleColor: 'text-foreground-secondary',
          icon: ShieldCheck,
          title: '口径已变更',
          desc: '相邻两次评测的判定口径不同，可用率不能直接相减，本次不给结论',
        };
      }
      if (uncomparable.value) {
        return {
          banner: 'border-border-light bg-background-subtle',
          iconClass: 'bg-background-active text-foreground-secondary',
          titleColor: 'text-foreground-secondary',
          icon: ShieldCheck,
          title: '两次无法比较',
          desc:
            props.data.note ||
            `两次跑的用例不同，只比较了共同测过的 ${props.data.comparableCases} 条，不能据此判断有没有退步`,
        };
      }
      if (props.data.regressed.length > 0) {
        return {
          banner: 'border-danger/30 bg-danger/5',
          iconClass: 'bg-danger/10 text-danger',
          titleColor: 'text-danger',
          icon: ShieldAlert,
          title: '有退步用例',
          desc: `${props.data.regressed.length} 条用例从可用变成不可用，需要复核生成链路`,
        };
      }
      return {
        banner: 'border-success/30 bg-success/5',
        iconClass: 'bg-success/10 text-success',
        titleColor: 'text-success',
        icon: ShieldCheck,
        title: '没有退步',
        desc:
          props.data.fixed.length > 0
            ? `比上次修好了 ${props.data.fixed.length} 条用例`
            : '与上次相比没有用例从可用变成不可用',
      };
    });

    const deltaText = computed(() => {
      if (!comparable.value) return '—';
      const value = props.data.delta as number;
      const sign = value > 0 ? '+' : '';
      return `${sign}${toPercent(value)}pt`;
    });

    return () => (
      <PanelCard
        title="本次概况"
        titleHint={CONCEPT_HELP.regressionRun}
        desc={[latest.value?.runId ?? '', toRunTimeLabel(latest.value?.generatedAt)].filter(Boolean).join(' · ')}
        icon={ShieldCheck}
      >
        {{
          default: () => (
            <>
              <div class={cn(gateBannerClass, tone.value.banner)}>
                <span class={cn(gateIconClass, tone.value.iconClass)}>
                  {(() => {
                    const Icon = tone.value.icon;
                    return <Icon class="size-4.5" />;
                  })()}
                </span>
                <div class="min-w-0">
                  <div class={cn(gateTitleClass, 'flex items-center gap-1', tone.value.titleColor)}>
                    <span>{tone.value.title}</span>
                    <ConceptHint content={CONCEPT_HELP.regressed} />
                  </div>
                  <div class={gateDescClass}>{tone.value.desc}</div>
                </div>
              </div>

              <dl class={factListClass}>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    可用率变化
                    <ConceptHint content={CONCEPT_HELP.delta} />
                  </dt>
                  <dd class={factValueClass}>{deltaText.value}</dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    退步 / 修复
                    <ConceptHint content={CONCEPT_HELP.regressed} />
                  </dt>
                  <dd class={factValueClass}>
                    <span class={props.data.regressed.length > 0 ? 'text-danger' : ''}>
                      {props.data.regressed.length}
                    </span>
                    <span class="mx-1 text-foreground-disabled">/</span>
                    <span class={props.data.fixed.length > 0 ? 'text-success' : ''}>{props.data.fixed.length}</span>
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    渲染无结论
                    <ConceptHint content={CONCEPT_HELP.renderInconclusive} />
                  </dt>
                  <dd class={factValueClass}>
                    {latest.value?.renderInconclusive ?? 0}
                    <span class="ml-1 text-[11px] font-normal text-foreground-secondary">条</span>
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    观察项
                    <ConceptHint content={CONCEPT_HELP.observations} />
                  </dt>
                  <dd class={factValueClass}>
                    {latest.value?.observationGaps ?? '—'}
                    <span class="ml-1 text-[11px] font-normal text-foreground-secondary">（不影响成败）</span>
                  </dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    口径版本
                    <ConceptHint content={CONCEPT_HELP.metricVersion} />
                  </dt>
                  <dd class={factValueClass}>v{props.data.metricVersion}</dd>
                </div>
                <div class={factRowClass}>
                  <dt class={cn(factLabelClass, 'flex items-center gap-1')}>
                    运行 ID
                    <ConceptHint content={CONCEPT_HELP.regressionRun} />
                  </dt>
                  <dd class={factMonoClass} title={latest.value?.runId ?? ''}>
                    {latest.value?.runId || '—'}
                  </dd>
                </div>
              </dl>

              {props.data.regressed.length > 0 ? (
                <div class="mt-3 flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] leading-4 text-foreground-secondary">退步用例：</span>
                  {props.data.regressed.map((id) => (
                    <span
                      key={id}
                      class="rounded bg-danger/10 px-1.5 py-px font-mono text-[10.5px] leading-4 text-danger"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              ) : null}
              {props.data.fixed.length > 0 ? (
                <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span class="text-[11px] leading-4 text-foreground-secondary">已修复：</span>
                  {props.data.fixed.map((id) => (
                    <span
                      key={id}
                      class="rounded bg-success/10 px-1.5 py-px font-mono text-[10.5px] leading-4 text-success"
                    >
                      {id}
                    </span>
                  ))}
                </div>
              ) : null}
              {/* note 在「无法比较」时已用作结论正文，这里只补有退步明细的情况，避免同一句话出现两遍 */}
              {props.data.note && !uncomparable.value ? (
                <p class="m-0 mt-2 text-[11px] leading-4 text-foreground-disabled">{props.data.note}</p>
              ) : null}
            </>
          ),
        }}
      </PanelCard>
    );
  },
});
