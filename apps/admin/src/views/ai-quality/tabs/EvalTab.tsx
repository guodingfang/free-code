import { defineComponent, onActivated, onDeactivated, onMounted, ref } from 'vue';
import Lightbulb from '~icons/lucide/lightbulb';
import { listCandidatesApi } from '@/api';
import CaseSetTab from './CaseSetTab';
import RegressionTab from './RegressionTab';
import RunEvalPanel from '../components/RunEvalPanel';
import Segment, { type SegmentItem } from '../components/Segment';
import { activeEvalSegment, pendingFocusCaseId } from './activeTab';

const SEGMENTS: SegmentItem[] = [
  { label: '可用率回归', value: 'regression' },
  { label: '评测用例', value: 'cases' },
];

/**
 * 评测（「可用率回归」+「评测用例」合并）。
 *
 * 分段进标题位、跑评测进面板 banner：标题与操作各占一行会白吃 80px，
 * 而这两块都属于「同一个面板的头部」，分开摆看着像两套导航。
 *
 * 待审候选挂在「评测用例」分段里，但**默认停在「可用率回归」** —— 所以候选数在这里
 * 再露一次：点它直接切到题库分段并打开审核弹框，不用先猜入口在哪。
 */
export default defineComponent({
  name: 'AiQualityEvalTab',
  setup() {
    // 与「页面列表 → 已是一道题 · 查看」共用：跳进来时直接落在题库分段
    const segment = activeEvalSegment;
    /** 评测完成后强制重挂当前分段，让结果重新拉取 */
    const revision = ref(0);
    const pendingCandidates = ref(0);
    /** 点「候选」时递增，让 CaseSetTab 打开审核弹框 */
    const openCandidatesSignal = ref(0);

    const loadCandidates = async () => {
      const result = await listCandidatesApi('candidate').catch(() => null);
      pendingCandidates.value = result?.total ?? 0;
    };

    onMounted(loadCandidates);
    // 路由 keepAlive：从页面管理（登记为考题）切回来时要重算
    let leftOnce = false;
    onDeactivated(() => (leftOnce = true));
    onActivated(() => {
      if (!leftOnce) return;
      leftOnce = false;
      void loadCandidates();
    });

    const goCandidates = () => {
      segment.value = 'cases';
      openCandidatesSignal.value += 1;
    };

    const segmentSlot = () => (
      <span class="flex flex-wrap items-center gap-2">
        <Segment
          inline
          modelValue={segment.value}
          items={SEGMENTS}
          onUpdate:modelValue={(value: string) => {
            if (value === 'regression' || value === 'cases') segment.value = value;
          }}
        />
        {pendingCandidates.value > 0 ? (
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2 py-[1px] font-[inherit] text-[11px] leading-4 text-warning"
            title="从真实协作样本派生的候选题，确认后才进题库"
            onClick={goCandidates}
          >
            <Lightbulb class="size-3" />
            待审候选 {pendingCandidates.value}
          </button>
        ) : null}
      </span>
    );

    const runBar = () => <RunEvalPanel onFinished={() => (revision.value += 1)} />;

    return () => (
      <div class="flex h-full min-h-0 flex-col">
        {segment.value === 'regression' ? (
          <RegressionTab key={`regression-${revision.value}`} titleExtra={segmentSlot} bannerExtra={runBar} />
        ) : (
          <CaseSetTab
            key="cases"
            titleExtra={segmentSlot}
            bannerExtra={runBar}
            focusCaseId={pendingFocusCaseId.value}
            onCaseFocused={() => (pendingFocusCaseId.value = '')}
            openCandidatesSignal={openCandidatesSignal.value}
            onCandidatesChanged={loadCandidates}
            onCandidatesOpened={() => (openCandidatesSignal.value = 0)}
          />
        )}
      </div>
    );
  },
});
