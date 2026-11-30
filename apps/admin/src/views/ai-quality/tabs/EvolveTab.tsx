import { defineComponent, ref } from 'vue';
import ComponentKnowledgeTab from './ComponentKnowledgeTab';
import ExemplarTab from './ExemplarTab';
import VariantTab from './VariantTab';
import Segment, { type SegmentItem } from '../components/Segment';
import LessonsPanel from '../components/LessonsPanel';
import SuggestionQueue from '../components/SuggestionQueue';

const SEGMENTS: SegmentItem[] = [
  // 规则台账是首屏主体：它决定模型下一轮被喂什么，是「改什么」的直接手段
  { label: '规则台账', value: 'lessons' },
  { label: '改进建议', value: 'suggestions' },
  { label: '组件知识', value: 'components' },
  { label: '范例池', value: 'exemplars' },
  { label: '演进变体', value: 'variants' },
];

/**
 * 自成长（规则台账 + 改善手段）。
 *
 * 分段放进面板标题位，各块共用一行标题 + 操作。
 * 「规则台账」是主体：其余三块是管理视图（契约 / 语料 / prompt 变体），按需切换。
 */
export default defineComponent({
  name: 'AiQualityEvolveTab',
  setup() {
    const segment = ref('lessons');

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
        {segment.value === 'lessons' ? (
          <LessonsPanel titleExtra={segmentSlot} />
        ) : segment.value === 'suggestions' ? (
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
