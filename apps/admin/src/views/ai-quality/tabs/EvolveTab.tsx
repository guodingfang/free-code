import { defineComponent, ref } from 'vue';
import ComponentKnowledgeTab from './ComponentKnowledgeTab';
import ExemplarTab from './ExemplarTab';
import VariantTab from './VariantTab';
import Segment, { type SegmentItem } from '../components/Segment';
import SuggestionQueue from '../components/SuggestionQueue';

const SEGMENTS: SegmentItem[] = [
  // 建议队列是首屏主体：打开这个页签就是为了知道「该改什么」
  { label: '改进建议', value: 'suggestions' },
  { label: '组件知识', value: 'components' },
  { label: '范例池', value: 'exemplars' },
  { label: '演进变体', value: 'variants' },
];

const PANEL_TITLES: Record<string, string> = {
  components: '组件知识',
  exemplars: '范例池',
  variants: '演进变体',
};

/**
 * 自成长（原「组件知识」+「范例池」+「演进变体」+ 建议队列）。
 *
 * 分段放进面板标题位，四块共用一行标题 + 操作，不再出现「演进变体」
 * 在分段和标题里各写一遍的重复。
 */
export default defineComponent({
  name: 'AiQualityEvolveTab',
  setup() {
    const segment = ref('suggestions');

    const segmentSlot = () => (
      <Segment
        inline
        modelValue={segment.value}
        items={SEGMENTS}
        onUpdate:modelValue={(value: string) => (segment.value = value)}
      />
    );

    return () => (
      <div class="flex h-full min-h-0 flex-col gap-2">
        {segment.value === 'suggestions' ? (
          <SuggestionQueue titleExtra={segmentSlot} />
        ) : (
          <div class="flex min-h-0 flex-1 flex-col">
            {segment.value === 'components' ? <ComponentKnowledgeTab titleExtra={segmentSlot} /> : null}
            {segment.value === 'exemplars' ? <ExemplarTab titleExtra={segmentSlot} /> : null}
            {segment.value === 'variants' ? <VariantTab titleExtra={segmentSlot} /> : null}
          </div>
        )}
      </div>
    );
  },
});
