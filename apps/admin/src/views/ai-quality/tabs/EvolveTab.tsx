import { defineComponent, ref } from 'vue';
import ExemplarTab from './ExemplarTab';
import ItemsPanel from '../components/ItemsPanel';
import Segment, { type SegmentItem } from '../components/Segment';

const SEGMENTS: SegmentItem[] = [
  // 台账是这一页的全部：所有能改生成行为的东西只有 /quality/items 一个来源
  { label: '记忆台账', value: 'items' },
  // 范例池是知识语料（检索侧），由知识域维护
  { label: '范例池', value: 'exemplars' },
];

/**
 * 记忆：记住了什么、最近有没有用上。
 *
 * 主体是 items 台账的三段式（待处理 → 生效 → 已停用）；
 * 「改进建议」已随 `/quality/suggestions/*` 下线；「候选」按产物归属挪到「评测 → 题库」
 * （候选的产物是题，消费方是判分器；记忆只管规则）。组件知识与演进变体（A/B）也已删除。
 */
export default defineComponent({
  name: 'AiQualityEvolveTab',
  setup() {
    const segment = ref('items');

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
        {segment.value === 'items' ? (
          <ItemsPanel titleExtra={segmentSlot} />
        ) : (
          <div class="flex min-h-0 flex-1 flex-col">
            <ExemplarTab titleExtra={segmentSlot} />
          </div>
        )}
      </div>
    );
  },
});
