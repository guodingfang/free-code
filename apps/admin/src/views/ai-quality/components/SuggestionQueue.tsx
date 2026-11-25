import { computed, defineComponent, onMounted, PropType, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import CircleAlert from '~icons/lucide/circle-alert';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import { Button } from '@free-code/ui';
import {
  decideSuggestionApi,
  generateSuggestionsApi,
  getSuggestionStatsApi,
  listSuggestionsApi,
  type QualitySuggestion,
  type SuggestionStats,
  type SuggestionVerdict,
} from '@/api';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { cn } from '@/utils/cn';
import { toPercent } from '../utils';
import { panelFooterTipClass } from '../styles';
import { TabPanelPage } from '@free-code/ui';

/** 生成/裁决建议属于「改口径」类操作，需要 manage 权限 */
const MANAGE_PERMISSION = 'ai:eval:manage';

const VERDICT_STYLE: Record<SuggestionVerdict, { text: string; cls: string }> = {
  pending: { text: '观察中', cls: 'bg-background-subtle text-foreground-secondary' },
  effective: { text: '有效', cls: 'bg-success/10 text-success' },
  no_effect: { text: '无变化', cls: 'bg-background-subtle text-foreground-secondary' },
  worse: { text: '更差', cls: 'bg-danger/10 text-danger' },
  unknown: { text: '无法判定', cls: 'bg-background-subtle text-foreground-disabled' },
};

/**
 * 建议队列：从「发现问题」到「改完有没有用」的闭环。
 *
 * 效果回看是闭环的关键——只显示「已采纳」等于只记了个状态，
 * 下次看到同样问题没人知道上次改动有没有用。
 */
export default defineComponent({
  name: 'AiQualitySuggestionQueue',
  props: {
    /** 跳转到某个页签（如去评测看基线） */
    onJump: { type: Function as PropType<(tab: string) => void>, default: undefined },
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const list = ref<QualitySuggestion[]>([]);
    const stats = ref<SuggestionStats | null>(null);
    const loading = ref(false);
    const generating = ref(false);
    const deciding = ref('');

    const canManage = computed(() => hasAuth(MANAGE_PERMISSION));

    const load = async () => {
      loading.value = true;
      try {
        const [listResult, statsResult] = await Promise.allSettled([
          listSuggestionsApi('pending'),
          getSuggestionStatsApi(),
        ]);
        list.value = listResult.status === 'fulfilled' ? listResult.value.list : [];
        stats.value = statsResult.status === 'fulfilled' ? statsResult.value : null;
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const generate = async () => {
      if (generating.value) return;
      generating.value = true;
      try {
        await generateSuggestionsApi(7);
        ElMessage.success('已生成建议');
        await load();
      } finally {
        generating.value = false;
      }
    };

    const decide = async (item: QualitySuggestion, action: 'accept' | 'ignore') => {
      if (deciding.value) return;
      try {
        await ElMessageBox.confirm(
          action === 'accept'
            ? '采纳后会记录基线值，并在 7 天后自动回看这次改动的效果（是否真的改善了）。'
            : '忽略后不再出现在待处理列表，也不会跟踪效果。',
          action === 'accept' ? '采纳建议' : '忽略建议',
          { type: 'warning', confirmButtonText: action === 'accept' ? '采纳' : '忽略', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      deciding.value = item.id;
      try {
        await decideSuggestionApi({ id: item.id, action });
        ElMessage.success(action === 'accept' ? '已采纳，7 天后回看效果' : '已忽略');
        await load();
      } catch (error: any) {
        // 1200 = 已被处理过：刷新列表即可，不要弹错
        if (error?.code === 1200) await load();
      } finally {
        deciding.value = '';
      }
    };

    /** 基线值 → 展示成百分比；没有基线值时说明无法判定 */
    const baselineText = (item: QualitySuggestion) =>
      item.baselineValue == null ? '无基线值' : `基线 ${toPercent(item.baselineValue)}%`;

    const effectText = (item: QualitySuggestion) => {
      if (item.verdict === 'pending') {
        return item.effectDueAt ? `观察中，${item.effectDueAt.slice(0, 10)} 回看` : '观察中';
      }
      if (item.effectDelta == null) return VERDICT_STYLE[item.verdict].text;
      const sign = item.effectDelta >= 0 ? '+' : '';
      return `${sign}${toPercent(item.effectDelta)}pt`;
    };

    const countsChip = computed(() => {
      const counts = stats.value?.counts;
      if (!counts) return '';
      return `待处理 ${counts.pending} · 已采纳 ${counts.accepted} · 已忽略 ${counts.ignored}`;
    });

    const verdictSummary = computed(() => {
      const verdicts = stats.value?.verdicts;
      if (!verdicts) return '';
      const effective = verdicts.effective;
      const worse = verdicts.worse;
      const noEffect = verdicts.no_effect;
      if (effective + worse + noEffect === 0) return '还没有回看过的改动';
      return `已回看：有效 ${effective} · 无变化 ${noEffect} · 更差 ${worse}`;
    });

    return () => (
      <TabPanelPage>
        <ListPanel
          title="改进建议"
          description="从失败与偏差里提出可执行的改进；采纳后 7 天自动回看效果"
          icon={Sparkles}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                待处理 <span class={countChipValueClass}>{stats.value?.counts.pending ?? 0}</span>
              </span>
            ),
            actions: () => (
              <>
                {canManage.value ? (
                  <Button disabled={generating.value || loading.value} onClick={generate}>
                    <Sparkles class={cn('size-3.5', generating.value && 'animate-spin')} />
                    生成建议
                  </Button>
                ) : null}
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            default: () =>
              list.value.length === 0 && !loading.value ? (
                <div class="flex flex-1 items-center justify-center py-12">
                  <EmptyState
                    description="没有待处理的建议"
                    hint="单个问题桶失败少于 3 条时不会生成建议——门槛就是为了避免噪音。"
                  />
                </div>
              ) : (
                <div class="flex flex-col gap-2 px-5 py-3">
                  {list.value.map((item) => (
                    <article
                      key={item.id}
                      class="flex flex-col gap-1.5 rounded-xl border border-border-light bg-background-white p-3.5"
                    >
                      <div class="flex flex-wrap items-center gap-2">
                        <ElTag size="small" type="primary" effect="plain">
                          {item.type}
                        </ElTag>
                        <span class="min-w-0 flex-1 text-[13px] font-medium leading-5 text-foreground-emphasis">
                          {item.title}
                        </span>
                        <span
                          class={cn(
                            'inline-flex shrink-0 rounded-full px-2 py-[1px] text-[11px]',
                            VERDICT_STYLE[item.verdict].cls,
                          )}
                        >
                          {effectText(item)}
                        </span>
                      </div>

                      {item.evidence ? (
                        <span class="font-mono text-[11px] leading-4 text-foreground-disabled">{item.evidence}</span>
                      ) : null}

                      <p class="m-0 text-[11.5px] leading-4.5 text-foreground-secondary">{item.action}</p>

                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-foreground-disabled">
                        <span>目标维度 {item.targetDimension}</span>
                        <span>{baselineText(item)}</span>
                        {item.createdAt ? <span>提出于 {item.createdAt}</span> : null}
                        {item.decidedBy ? <span>裁决人 {item.decidedBy}</span> : null}
                      </div>

                      {canManage.value ? (
                        <div class="flex flex-wrap items-center gap-2">
                          <Button
                            type="primary"
                            disabled={deciding.value === item.id}
                            onClick={() => void decide(item, 'accept')}
                          >
                            采纳
                          </Button>
                          <Button disabled={deciding.value === item.id} onClick={() => void decide(item, 'ignore')}>
                            忽略
                          </Button>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              ),
          }}
        </ListPanel>

        <div class={panelFooterTipClass}>
          <span class="inline-flex items-start gap-1.5">
            <CircleAlert class="mt-0.5 size-3 shrink-0" />
            采纳后 7 天自动回看效果（有效 = 改善 ≥ 2pt）。只显示「已采纳」而没有效果回看，就只是记了个状态。
          </span>
          {verdictSummary.value ? <span>{verdictSummary.value}</span> : null}
        </div>
      </TabPanelPage>
    );
  },
});
