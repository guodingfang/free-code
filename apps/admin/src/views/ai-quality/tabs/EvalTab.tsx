import { defineComponent, ref } from 'vue';
import CaseSetTab from './CaseSetTab';
import RegressionTab from './RegressionTab';
import RunEvalPanel from '../components/RunEvalPanel';
import Segment, { type SegmentItem } from '../components/Segment';

const SEGMENTS: SegmentItem[] = [
  { label: '可用率回归', value: 'regression' },
  { label: '评测用例', value: 'cases' },
];

/**
 * 评测（「可用率回归」+「评测用例」合并）。
 *
 * 分段进标题位、跑评测进面板 banner：标题与操作各占一行会白吃 80px，
 * 而这两块都属于「同一个面板的头部」，分开摆看着像两套导航。
 */
export default defineComponent({
  name: 'AiQualityEvalTab',
  setup() {
    const segment = ref('regression');
    /** 评测完成后强制重挂当前分段，让结果重新拉取 */
    const revision = ref(0);

    const segmentSlot = () => (
      <Segment
        inline
        modelValue={segment.value}
        items={SEGMENTS}
        onUpdate:modelValue={(value: string) => (segment.value = value)}
      />
    );

    const runBar = () => <RunEvalPanel onFinished={() => (revision.value += 1)} />;

    return () => (
      <div class="flex h-full min-h-0 flex-col">
        {segment.value === 'regression' ? (
          <RegressionTab key={`regression-${revision.value}`} titleExtra={segmentSlot} bannerExtra={runBar} />
        ) : (
          <CaseSetTab key="cases" titleExtra={segmentSlot} bannerExtra={runBar} />
        )}
      </div>
    );
  },
});
