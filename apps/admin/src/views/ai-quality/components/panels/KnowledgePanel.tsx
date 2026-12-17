import { computed, defineComponent, PropType } from 'vue';
import type { GrowthKnowledge } from '@/api';
import { toPercent } from '../../utils';
import { panelCardClass, panelDescClass, panelHeaderClass, panelHeaderMainClass, panelTitleClass } from '../../styles';
import { labelClass, tinyClass } from './text';

const KnowledgePanel = defineComponent({
  name: 'AiQualityKnowledgePanel',
  props: {
    knowledge: { type: Object as PropType<GrowthKnowledge>, required: true },
  },
  setup(props) {
    /** 分组样本少于 30 时不给结论，只标「样本不足」 */
    const UPLIFT_MIN_GROUP = 30;
    const rawUplift = (value: number | null) => (value == null ? '—' : `${value >= 0 ? '+' : ''}${toPercent(value)}pt`);
    const uplift = (value: number | null, groupA: number, groupB: number) => {
      if (value == null) return '样本不足';
      if (Math.min(groupA, groupB) < UPLIFT_MIN_GROUP) return '样本不足';
      return rawUplift(value);
    };
    const groupHint = (labelA: string, a: number, labelB: string, b: number, value: number | null) => {
      const base = `${labelA} ${a} / ${labelB} ${b} 个样本`;
      if (value != null && Math.min(a, b) < UPLIFT_MIN_GROUP) {
        return `${base}（原始差 ${rawUplift(value)}，少于 ${UPLIFT_MIN_GROUP} 个样本，仅供参考）`;
      }
      return base;
    };

    const rows = computed(() => {
      const list = [
        {
          key: 'retrieval',
          label: '检索覆盖率',
          value: props.knowledge.retrievalCoverage == null ? '—' : `${toPercent(props.knowledge.retrievalCoverage)}%`,
          hint: '生成时用到知识检索的比例',
        },
        {
          key: 'citation',
          label: '引用带来的提升',
          value: uplift(
            props.knowledge.citationUplift,
            props.knowledge.citationGroupSize,
            props.knowledge.noCitationGroupSize,
          ),
          hint: groupHint(
            '有引用',
            props.knowledge.citationGroupSize,
            '无引用',
            props.knowledge.noCitationGroupSize,
            props.knowledge.citationUplift,
          ),
        },
        {
          key: 'exemplar',
          label: '范例命中率',
          value: props.knowledge.exemplarHitRate == null ? '—' : `${toPercent(props.knowledge.exemplarHitRate)}%`,
          hint: '生成时命中范例池的比例',
        },
        {
          key: 'exemplarUplift',
          label: '范例带来的提升',
          value: uplift(
            props.knowledge.exemplarUplift,
            props.knowledge.exemplarGroupSize,
            props.knowledge.noExemplarGroupSize,
          ),
          hint: groupHint(
            '命中',
            props.knowledge.exemplarGroupSize,
            '未命中',
            props.knowledge.noExemplarGroupSize,
            props.knowledge.exemplarUplift,
          ),
        },
      ];
      const knowledge = props.knowledge;
      const hasReferencePage =
        knowledge.referencePageHitRate != null ||
        knowledge.referencePageUplift != null ||
        knowledge.referencePageGroupSize > 0 ||
        knowledge.noReferencePageGroupSize > 0;
      if (hasReferencePage) {
        list.push(
          {
            key: 'referencePage',
            label: '参考页命中率',
            value: knowledge.referencePageHitRate == null ? '—' : `${toPercent(knowledge.referencePageHitRate)}%`,
            hint: '生成时参考了相似历史页面的比例',
          },
          {
            key: 'referencePageUplift',
            label: '参考页带来的提升',
            value: uplift(
              knowledge.referencePageUplift,
              knowledge.referencePageGroupSize,
              knowledge.noReferencePageGroupSize,
            ),
            hint: groupHint(
              '命中',
              knowledge.referencePageGroupSize,
              '未命中',
              knowledge.noReferencePageGroupSize,
              knowledge.referencePageUplift,
            ),
          },
        );
      }
      return list;
    });

    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>知识传导</h3>
              <p class={panelDescClass}>知识检索、范例池与参考页对生成质量的实际贡献；分组样本少于 30 个时不作结论</p>
            </div>
          </div>
        </header>
        <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows.value.map((row) => (
            <div key={row.key} class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2">
              <span class={labelClass}>{row.label}</span>
              <span class="text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis">{row.value}</span>
              <span class={tinyClass}>{row.hint}</span>
            </div>
          ))}
        </div>
      </section>
    );
  },
});

export default KnowledgePanel;
