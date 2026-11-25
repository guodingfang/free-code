import { computed, defineComponent, onMounted, ref, type PropType } from 'vue';
import { ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElTag } from 'element-plus';
import FlaskConical from '~icons/lucide/flask-conical';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import TriangleAlert from '~icons/lucide/triangle-alert';
import {
  getVariantDetailApi,
  getVariantStatsApi,
  listVariantsApi,
  proposeVariantApi,
  type VariantDetail,
  type VariantItem,
  type VariantStats,
  type VariantStatus,
} from '@/api';
import { Button, Dialog, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import ConceptHint from '../components/ConceptHint';
import VariantDetailDialog from '../components/VariantDetailDialog';
import { CONCEPT_HELP } from '../concepts';
import {
  metricLabelClass,
  panelFooterTipClass,
  panelSectionClass,
  resultRowClass,
  stateBadgeBase,
  variantContentClass,
} from '../styles';
import {
  VARIANT_STATUS_HINT,
  VARIANT_STATUS_LABEL,
  VARIANT_STATUS_OPTIONS,
  VARIANT_STATUS_TAG,
  variantDeltaText,
} from '../variant';
import { cn } from '@/utils/cn';

const EVAL_PERMISSION = 'ai:eval:manage';

const statusBadge: Record<VariantStatus, string> = {
  draft: 'bg-background-subtle text-foreground-secondary',
  testing: 'bg-primary/10 text-primary',
  adopted: 'bg-success/10 text-success',
  rejected: 'bg-danger/10 text-danger',
  retired: 'bg-background-subtle text-foreground-disabled',
};

/**
 * D · 演进变体：候选 → A/B → 裁决 → 注入生成。
 *
 * A/B 已由后端做成任务（`runs/start` 的 `mode: 'ab'`），入口在变体详情里的「发起 A/B」，
 * 会真的跑基线臂 + 候选臂两轮并按阈值自动裁决。
 *
 * ⚠️ 人工「直接采纳」会**立即注入所有生产生成**，所以它必须是兜底手段而不是主路径。
 */
export default defineComponent({
  name: 'AiQualityVariantTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const stats = ref<VariantStats | null>(null);
    const list = ref<VariantItem[]>([]);
    const statusFilter = ref<VariantStatus | ''>('');
    const loading = ref(false);

    const detailVisible = ref(false);
    const detail = ref<VariantDetail | null>(null);
    const detailLoading = ref(false);

    const proposeVisible = ref(false);
    const proposing = ref(false);
    const proposeForm = ref({ scope: 'PROMPT_FRAGMENT', content: '', reason: '' });

    const canOperate = computed(() => hasAuth(EVAL_PERMISSION));

    const load = async () => {
      loading.value = true;
      try {
        const [statsResult, listResult] = await Promise.allSettled([
          getVariantStatsApi(),
          listVariantsApi(statusFilter.value || undefined),
        ]);
        stats.value = statsResult.status === 'fulfilled' ? statsResult.value : null;
        list.value = listResult.status === 'fulfilled' ? listResult.value : [];
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const refreshDetail = async (id: string) => {
      try {
        const next = await getVariantDetailApi(id);
        if (next) detail.value = next;
      } catch {
        // 详情刷新失败不影响列表
      }
    };

    const openDetail = async (item: VariantItem) => {
      detailVisible.value = true;
      detailLoading.value = true;
      detail.value = null;
      try {
        detail.value = await getVariantDetailApi(item.id);
      } finally {
        detailLoading.value = false;
      }
    };

    const openPropose = () => {
      proposeForm.value = { scope: 'PROMPT_FRAGMENT', content: '', reason: '' };
      proposeVisible.value = true;
    };

    const submitPropose = async () => {
      const content = proposeForm.value.content.trim();
      if (!content) {
        ElMessage.warning('请填写变体内容');
        return;
      }
      proposing.value = true;
      try {
        const created = await proposeVariantApi({
          scope: proposeForm.value.scope,
          content,
          reason: proposeForm.value.reason.trim(),
        });
        if (created) {
          ElMessage.success('已提出候选，进入草稿状态');
          proposeVisible.value = false;
          await load();
        }
      } finally {
        proposing.value = false;
      }
    };

    /** 全局注入开关关闭时，已采纳的变体也不会进入 prompt —— 必须醒目提示 */
    const injectDisabled = computed(() => stats.value != null && !stats.value.injectEnabled);

    const countsText = computed(() => {
      const counts = stats.value?.counts;
      if (!counts) return '';
      return VARIANT_STATUS_OPTIONS.map((option) => `${option.label} ${counts[option.value] ?? 0}`).join(' · ');
    });

    return () => (
      <TabPanelPage>
        <ListPanel
          title="演进变体"
          description="把「改 prompt」变成可测量、可回滚的动作：候选 → A/B → 裁决 → 注入生成"
          icon={FlaskConical}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                共 <span class={countChipValueClass}>{stats.value?.total ?? 0}</span> 条
              </span>
            ),
            actions: () => (
              <>
                {injectDisabled.value ? (
                  <span class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-[1px] text-[11px] leading-4.5 text-warning">
                    <TriangleAlert class="size-3" />
                    注入已关闭
                  </span>
                ) : null}
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
                {canOperate.value ? (
                  <Button type="primary" onClick={openPropose}>
                    <Plus class="size-3.5" />
                    提出候选
                  </Button>
                ) : null}
              </>
            ),
            toolbar: () => (
              <div class="flex flex-wrap items-center gap-2.5">
                <ElSelect
                  v-model={statusFilter.value}
                  clearable
                  placeholder="全部状态"
                  class="w-32!"
                  onChange={() => void load()}
                >
                  {VARIANT_STATUS_OPTIONS.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
                <span class="text-[11px] leading-4 text-foreground-disabled">{countsText.value}</span>
              </div>
            ),
            default: () => (
              <>
                {injectDisabled.value ? (
                  <p class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    全局注入开关已关闭：即使变体状态是「已采纳」，也不会进入生成提示词。
                  </p>
                ) : null}

                <div class={panelSectionClass}>
                  {list.value.length ? (
                    <div class="flex flex-col gap-2">
                      {list.value.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          class={cn(resultRowClass, 'cursor-pointer text-left hover:border-primary/40')}
                          onClick={() => void openDetail(item)}
                        >
                          <div class="flex flex-wrap items-center gap-2">
                            <span class={cn(stateBadgeBase, statusBadge[item.status])}>
                              {VARIANT_STATUS_LABEL[item.status]}
                            </span>
                            <ElTag size="small" type={VARIANT_STATUS_TAG[item.status]} effect="plain">
                              {VARIANT_STATUS_HINT[item.status]}
                            </ElTag>
                            <span class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary">
                              {item.scope}
                            </span>
                            <span class="flex-1" />
                            <span class="text-[10.5px] text-foreground-disabled">v{item.version}</span>
                          </div>
                          <div class={variantContentClass}>{item.content}</div>
                          {item.reason ? (
                            <span class="text-[11px] leading-4 text-foreground-secondary">理由：{item.reason}</span>
                          ) : null}
                          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] leading-4 text-foreground-disabled">
                            <span>{item.decidedBy === 'auto' ? '自动裁决' : '人工裁决'}</span>
                            <span>创建 {item.createdAt || '—'}</span>
                            {item.decidedAt ? <span>裁决 {item.decidedAt}</span> : null}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : loading.value ? null : (
                    <div class="flex flex-col items-center justify-center gap-2 py-12">
                      <EmptyState
                        description={statusFilter.value ? '该状态下没有变体' : '还没有任何变体'}
                        hint="系统会从基线失败用例里自动提出候选；也可以手动「提出候选」后跑脚本做 A/B。"
                      />
                    </div>
                  )}
                </div>

                <div class={panelFooterTipClass}>
                  <span>
                    A/B 在变体详情里发起，会跑基线臂 + 候选臂两轮（用例数 × 2 次生成）并按阈值自动裁决。
                    「直接采纳」会立即注入所有生产生成，属于兜底手段。
                  </span>
                </div>
              </>
            ),
          }}
        </ListPanel>

        {/* A/B 的结果落在变体上（状态被自动裁决改写），完成后要重拉列表与详情 */}
        <VariantDetailDialog
          v-model={detailVisible.value}
          detail={detail.value}
          status={detail.value?.status ?? 'draft'}
          canOperate={canOperate.value}
          onDecided={() => void load()}
          onAbFinished={() => {
            void load();
            if (detail.value) void refreshDetail(detail.value.id);
          }}
        />

        <Dialog
          modelValue={proposeVisible.value}
          title="提出变体候选"
          width="620px"
          autoHeight
          appendToBody
          onUpdate:modelValue={(value: boolean) => (proposeVisible.value = value)}
        >
          {{
            default: () => (
              <div class="flex flex-col gap-3">
                <div class="flex flex-col gap-1">
                  <span class={metricLabelClass}>作用范围</span>
                  <ElSelect v-model={proposeForm.value.scope} style={{ width: '100%' }}>
                    <ElOption label="提示词片段（PROMPT_FRAGMENT）" value="PROMPT_FRAGMENT" />
                  </ElSelect>
                </div>
                <div class="flex flex-col gap-1">
                  <span class={metricLabelClass}>变体内容</span>
                  <ElInput
                    v-model={proposeForm.value.content}
                    type="textarea"
                    rows={4}
                    placeholder="一段附加指令，例如：页面只保留一个图表网格，多个图表用 Tabs 分页承载。"
                  />
                </div>
                <div class="flex flex-col gap-1">
                  <span class={metricLabelClass}>提出理由</span>
                  <ElInput
                    v-model={proposeForm.value.reason}
                    placeholder="为什么提这个，例如：基线里反复出现 maxChartGrids 超限"
                  />
                </div>
                <span class="text-[11px] leading-4 text-foreground-secondary">
                  新候选进入「草稿」状态，不会立刻影响生成。想让它生效：先在详情里发起 A/B
                  验证，或直接采纳（会立即注入所有生产生成）。
                </span>
              </div>
            ),
            footer: () => (
              <div class="flex items-center justify-end gap-2">
                <Button disabled={proposing.value} onClick={() => (proposeVisible.value = false)}>
                  取消
                </Button>
                <Button type="primary" loading={proposing.value} onClick={submitPropose}>
                  提出候选
                </Button>
              </div>
            ),
          }}
        </Dialog>
      </TabPanelPage>
    );
  },
});
