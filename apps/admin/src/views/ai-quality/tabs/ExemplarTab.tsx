import { computed, defineComponent, onMounted, ref, type PropType } from 'vue';
import { ElInput, ElInputNumber, ElMessage, ElMessageBox, ElTag } from 'element-plus';
import Archive from '~icons/lucide/archive';
import Library from '~icons/lucide/library';
import RefreshCw from '~icons/lucide/refresh-cw';
import Search from '~icons/lucide/search';
import TriangleAlert from '~icons/lucide/triangle-alert';
import {
  getExemplarStatsApi,
  searchExemplarsApi,
  setExemplarEnabledApi,
  type ExemplarItem,
  type ExemplarStats,
} from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import {
  kpiStripCellClass,
  kpiStripClass4,
  kpiStripValueClass,
  panelFooterTipClass,
  panelSectionClass,
  resultRowClass,
} from '../styles';
import { cn } from '@/utils/cn';

const OPS_PERMISSION = 'knowledge:ops:manage';
const DEFAULT_PROMPT = '做一个营收总览页面，包含指标卡和趋势图';

/**
 * C · 生成范例池。
 *
 * 检索框是**排查工具**（「这条需求会给模型看哪些范例」），不是模糊搜索：
 * 判定要求与需求共享至少 2 个中文 2-gram，无相关范例返回空数组。
 */
export default defineComponent({
  name: 'AiQualityExemplarTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const stats = ref<ExemplarStats | null>(null);
    const loading = ref(false);
    const searching = ref(false);
    const prompt = ref(DEFAULT_PROMPT);
    const limit = ref(3);
    const results = ref<ExemplarItem[]>([]);
    const searched = ref(false);
    const toggling = ref('');

    const canOperate = computed(() => hasAuth(OPS_PERMISSION));

    /** 池子里有数据但从未命中：通常不是范例池的问题，而是内部 token 没配 */
    const neverHit = computed(() => stats.value != null && stats.value.exemplarCount > 0 && stats.value.hitTotal === 0);

    const loadStats = async () => {
      loading.value = true;
      try {
        stats.value = await getExemplarStatsApi();
      } finally {
        loading.value = false;
      }
    };

    const search = async () => {
      const text = prompt.value.trim();
      if (!text) {
        ElMessage.warning('请输入需求原文');
        return;
      }
      searching.value = true;
      try {
        results.value = await searchExemplarsApi({ prompt: text, limit: limit.value });
        searched.value = true;
      } finally {
        searching.value = false;
      }
    };

    const toggle = async (item: ExemplarItem) => {
      const next = !item.enabled;
      try {
        await ElMessageBox.confirm(
          next
            ? `恢复后「${item.prompt}」会重新参与检索命中。`
            : `下架后「${item.prompt}」不再被检索命中。数据会保留，可随时恢复，不是删除。`,
          next ? '恢复范例' : '下架范例',
          { type: 'warning', confirmButtonText: next ? '恢复' : '下架', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      toggling.value = item.id;
      try {
        await setExemplarEnabledApi({ id: item.id, enabled: next });
        results.value = results.value.map((row) => (row.id === item.id ? { ...row, enabled: next } : row));
        ElMessage.success(next ? '已恢复' : '已下架，可随时恢复');
        void loadStats();
      } finally {
        toggling.value = '';
      }
    };

    onMounted(loadStats);

    const items = computed(() => [
      {
        key: 'count',
        label: '可用范例',
        value: String(stats.value?.exemplarCount ?? 0),
        unit: '条',
        hint: '去重后入库的零错生成结果',
        help: CONCEPT_HELP.exemplarPool,
      },
      {
        key: 'hit',
        label: '累计命中',
        value: String(stats.value?.hitTotal ?? 0),
        unit: '次',
        // 删掉「入库门槛」这张常量卡；命中数改为配置健康检查的入口
        hint: neverHit.value ? '有数据但从未命中 → 见下方健康提示' : '被检索命中并喂给模型的次数',
        help: CONCEPT_HELP.hitTotal,
      },
    ]);

    return () => (
      <TabPanelPage>
        <ListPanel
          title="生成范例池"
          description="校验零错误的历史生成结果按需求原文存成 few-shot 语料，生成时检索相似范例喂给模型"
          icon={Library}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                累计命中 <span class={countChipValueClass}>{stats.value?.hitTotal ?? 0}</span> 次
              </span>
            ),
            actions: () => (
              <>
                {neverHit.value ? (
                  <span class="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-[1px] text-[11px] leading-4.5 text-warning">
                    <TriangleAlert class="size-3" />
                    从未命中
                  </span>
                ) : null}
                <Button disabled={loading.value} onClick={loadStats}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
            ),
            toolbar: () => (
              <div class="flex flex-wrap items-center gap-2.5">
                <ElInput
                  v-model={prompt.value}
                  placeholder="粘贴需求原文，例如「做一个营收总览页面，包含指标卡和趋势图」"
                  class="min-w-0 flex-1"
                  clearable
                  onKeydown={(event: KeyboardEvent) => {
                    if (event.key === 'Enter') void search();
                  }}
                />
                <ElInputNumber v-model={limit.value} min={1} max={10} step={1} class="w-24!" />
                <Button type="primary" loading={searching.value} onClick={search}>
                  <Search class="size-3.5" />
                  检索
                </Button>
                <span class="text-[11px] leading-4 text-foreground-disabled">
                  排查用：要求与需求共享至少 2 个中文 2-gram，不是模糊搜索
                </span>
              </div>
            ),
            default: () => (
              <>
                <section class={kpiStripClass4}>
                  {items.value.map((item) => (
                    <div key={item.key} class={kpiStripCellClass}>
                      <div class="flex items-center gap-1.5">
                        <span class="min-w-0 truncate text-[11.5px] leading-4 text-foreground-secondary">
                          {item.label}
                        </span>
                        <ConceptHint content={item.help} />
                      </div>
                      <div class="flex items-baseline gap-1">
                        <span class={kpiStripValueClass}>{item.value}</span>
                        {item.unit ? (
                          <span class="text-[11.5px] leading-4 text-foreground-secondary">{item.unit}</span>
                        ) : null}
                      </div>
                      <span class="line-clamp-1 text-[10.5px] leading-4 text-foreground-disabled">{item.hint}</span>
                    </div>
                  ))}
                </section>

                {stats.value ? (
                  <div class="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border-light px-5 py-2 text-[11.5px] leading-4 text-foreground-secondary">
                    <span>
                      {stats.value.exemplarCount} 条 / {stats.value.distinctPrompts} 个需求 · 用户{' '}
                      {stats.value.bySource.user} / 评测 {stats.value.bySource.eval} / 未知{' '}
                      {stats.value.bySource.unknown}
                    </span>
                    {stats.value.exemplarCount > stats.value.distinctPrompts ? (
                      <span class="text-foreground-disabled">同一需求有多份样本，检索时按需求去重</span>
                    ) : null}
                  </div>
                ) : null}

                {neverHit.value ? (
                  <p class="flex shrink-0 items-start gap-1.5 border-b border-border-light bg-warning/[0.06] px-5 py-2.5 text-[11.5px] leading-4.5 text-warning">
                    <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                    池子里有 {stats.value?.exemplarCount} 条范例，但累计命中为 0 —— 检索从未命中。常见原因是服务端
                    KNOWLEDGE_INTERNAL_TOKEN 未配置，请提给后端排查。
                  </p>
                ) : null}

                <div class={panelSectionClass}>
                  {results.value.length ? (
                    <div class="flex flex-col gap-2">
                      {results.value.map((item) => (
                        <div key={item.id} class={resultRowClass}>
                          <div class="flex flex-wrap items-start gap-2">
                            <span class="min-w-0 flex-1 text-[12.5px] leading-5 text-foreground-emphasis">
                              {item.prompt}
                            </span>
                            <ElTag size="small" type={item.enabled ? 'success' : 'info'}>
                              {item.enabled ? '启用中' : '已下架'}
                            </ElTag>
                            {canOperate.value ? (
                              <Button
                                link
                                type={item.enabled ? 'warning' : 'primary'}
                                disabled={toggling.value === item.id}
                                onClick={() => void toggle(item)}
                              >
                                {item.enabled ? '下架' : '恢复'}
                              </Button>
                            ) : null}
                          </div>
                          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-foreground-secondary">
                            <span>组件 {item.componentCount} 个</span>
                            <span>质量 {Math.round(item.quality * 1000) / 10}%</span>
                            <span>被命中 {item.hitCount} 次</span>
                            {item.lastHitAt ? <span>最近命中 {item.lastHitAt}</span> : <span>还没被命中过</span>}
                          </div>
                          {item.elementTypes.length ? (
                            <div class="flex flex-wrap items-center gap-1">
                              {item.elementTypes.slice(0, 12).map((type) => (
                                <span
                                  key={type}
                                  class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary"
                                >
                                  {type}
                                </span>
                              ))}
                              {item.elementTypes.length > 12 ? (
                                <span class="text-[10.5px] text-foreground-disabled">
                                  +{item.elementTypes.length - 12}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : searched.value && !searching.value ? (
                    <div class="flex flex-col items-center justify-center gap-2 py-10">
                      <EmptyState
                        description="无相关范例"
                        hint="这是正常结果：判定要求与需求共享至少 2 个中文 2-gram，模型宁可不看范例也不用无关页面。"
                      />
                    </div>
                  ) : (
                    <div class="flex flex-col items-center justify-center gap-2 py-10">
                      <EmptyState
                        description="输入一条需求看它会看到哪些范例"
                        hint="这是排查工具，不是搜索功能：用来确认范例池给模型喂了什么参考页面。"
                      />
                    </div>
                  )}
                </div>

                <div class={panelFooterTipClass}>
                  <span class="inline-flex items-center gap-1">
                    <Archive class="size-3.5" />
                    下架不是删除：数据保留、可随时恢复，只是不再被检索命中。
                  </span>
                </div>
              </>
            ),
          }}
        </ListPanel>
      </TabPanelPage>
    );
  },
});
