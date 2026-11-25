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
    const uplift = (value: number | null) =>
      value == null ? '样本不足' : `${value >= 0 ? '+' : ''}${toPercent(value)}pt`;

    const rows = computed(() => [
      {
        key: 'retrieval',
        label: '检索覆盖率',
        value: props.knowledge.retrievalCoverage == null ? '—' : `${toPercent(props.knowledge.retrievalCoverage)}%`,
        hint: '生成时用到知识检索的比例',
      },
      {
        key: 'citation',
        label: '引用带来的提升',
        value: uplift(props.knowledge.citationUplift),
        hint: `有引用 ${props.knowledge.citationGroupSize} / 无引用 ${props.knowledge.noCitationGroupSize} 个样本`,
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
        value: uplift(props.knowledge.exemplarUplift),
        hint: `命中 ${props.knowledge.exemplarGroupSize} / 未命中 ${props.knowledge.noExemplarGroupSize} 个样本`,
      },
    ]);

    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>知识传导</h3>
              <p class={panelDescClass}>知识检索与范例池对生成质量的实际贡献；样本不足 3 个时不给结论</p>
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
