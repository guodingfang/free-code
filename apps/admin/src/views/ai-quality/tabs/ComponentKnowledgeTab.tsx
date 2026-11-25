import { computed, defineComponent, onMounted, ref, type PropType } from 'vue';
import { ElMessage, ElMessageBox, ElTooltip } from 'element-plus';
import CircleCheck from '~icons/lucide/circle-check';
import RefreshCw from '~icons/lucide/refresh-cw';
import ScanSearch from '~icons/lucide/scan-search';
import Wrench from '~icons/lucide/wrench';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import {
  getComponentKnowledgeStatsApi,
  getKnowledgeConflictsApi,
  getObservationStatsApi,
  reconcileComponentKnowledgeApi,
  type ComponentKnowledgeStats,
  type KnowledgeConflict,
  type ObservationStats,
} from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import { hasAuth } from '@/router/utils/auth';
import EmptyState from '@/components/EmptyState';
import { ListPanel, ListTable, countChipClass, countChipValueClass } from '@/components/list';
import ConceptHint from '../components/ConceptHint';
import { CONCEPT_HELP } from '../concepts';
import {
  arrowClass,
  compareRowClass,
  declaredTypeClass,
  hintLineClass,
  kpiStripCellClass,
  kpiStripClass4,
  kpiStripValueClass,
  observedTypeClass,
  panelFooterTipClass,
} from '../styles';
import { cn } from '@/utils/cn';

const OPS_PERMISSION = 'knowledge:ops:manage';

const conflictColumns: ITableColumn[] = [
  { field: 'componentType', title: '组件', minWidth: 150, slots: { default: 'componentType' } },
  { field: 'propPath', title: '属性路径', minWidth: 160, slots: { default: 'propPath' } },
  { field: 'declaredType', title: '声明 → 实际', minWidth: 260, slots: { default: 'types' } },
  { field: 'sampleCount', title: '样本', width: 90, align: 'right', slots: { default: 'sampleCount' } },
];

/**
 * B · 组件知识自愈：契约健康度 + 观测统计 + 偏差列表。
 *
 * 偏差列表为空**不是缺陷**，而是「契约健康」——所以空态是成功态。
 * 运维端点（ingest / reconcile）不在本页暴露：reconcile 会真改契约，影响后续所有生成。
 */
export default defineComponent({
  name: 'AiQualityComponentKnowledgeTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const knowledge = ref<ComponentKnowledgeStats | null>(null);
    const observation = ref<ObservationStats | null>(null);
    const conflicts = ref<KnowledgeConflict[]>([]);
    const loading = ref(false);
    const reconciling = ref(false);

    const canOperate = computed(() => hasAuth(OPS_PERMISSION));

    /**
     * 按观测修正契约：会**真的覆盖契约派生结果**，影响后续所有生成。
     * 确认文案必须把「影响面 + 将处理多少条」说清楚，否则等于让人闭眼点。
     */
    const reconcile = async () => {
      const samples = observation.value?.sampleTotal ?? 0;
      const targets = conflicts.value
        .slice(0, 5)
        .map((item) => `${item.componentType}.${item.propPath}：${item.declaredType} → ${item.observedType}`)
        .join('\n');
      try {
        await ElMessageBox.confirm(
          `该操作会按 ${samples} 次真实生成观测修正组件契约，影响后续所有页面生成。\n` +
            `当前有 ${conflicts.value.length} 条偏差将被处理：\n${targets}` +
            (conflicts.value.length > 5 ? `\n…等 ${conflicts.value.length} 条` : ''),
          '确认修正组件契约',
          {
            type: 'warning',
            confirmButtonText: '确认修正',
            cancelButtonText: '取消',
            confirmButtonClass: 'el-button--danger',
          },
        );
      } catch {
        return;
      }
      reconciling.value = true;
      try {
        await reconcileComponentKnowledgeApi(10);
        ElMessage.success('已按观测修正契约，正在重新拉取偏差列表');
        await load();
      } finally {
        reconciling.value = false;
      }
    };

    const load = async () => {
      loading.value = true;
      try {
        const [knowledgeResult, observationResult, conflictResult] = await Promise.allSettled([
          getComponentKnowledgeStatsApi(),
          getObservationStatsApi(),
          getKnowledgeConflictsApi(3),
        ]);
        knowledge.value = knowledgeResult.status === 'fulfilled' ? knowledgeResult.value : null;
        observation.value = observationResult.status === 'fulfilled' ? observationResult.value : null;
        conflicts.value = conflictResult.status === 'fulfilled' ? conflictResult.value : [];
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const healthy = computed(() => conflicts.value.length === 0);
    const conflictMismatch = computed(
      () => observation.value != null && observation.value.conflictCount !== conflicts.value.length,
    );

    /**
     * 只留 2 张：组件总数 / 平均置信度 / useWhen 覆盖率已删。
     * 前者是平台常量，后两者度量的是「有没有人填描述」，都不说明生成质量。
     */
    const items = computed(() => {
      const obs = observation.value;
      if (!knowledge.value) return [];
      return [
        {
          key: 'observation',
          label: '已观测组合',
          value: String(obs?.observationCount ?? 0),
          unit: '组',
          hint: `覆盖 ${obs?.componentCount ?? 0} 个组件`,
          help: CONCEPT_HELP.observation,
        },
        {
          key: 'conflict',
          label: '偏差条数',
          value: String(obs?.conflictCount ?? 0),
          unit: '条',
          hint: '声明与实际写法不一致的条目；修完会变少',
          help: CONCEPT_HELP.conflict,
        },
      ];
    });

    return () => (
      <TabPanelPage>
        <ListPanel
          title="组件知识"
          description="从真实生成结果统计「属性实际被写成什么类型」，与契约声明对比找偏差"
          icon={ScanSearch}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                累计 <span class={countChipValueClass}>{observation.value?.sampleTotal ?? 0}</span> 次样本 ·{' '}
                {healthy.value ? '契约健康' : `${conflicts.value.length} 条偏差`}
              </span>
            ),
            actions: () => (
              <>
                {canOperate.value && conflicts.value.length > 0 ? (
                  <Button loading={reconciling.value} disabled={loading.value} onClick={reconcile}>
                    <Wrench class="size-3.5" />
                    按观测修正契约
                  </Button>
                ) : null}
                <Button disabled={loading.value} onClick={load}>
                  <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                  刷新
                </Button>
              </>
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
                        <span class="text-[11.5px] leading-4 text-foreground-secondary">{item.unit}</span>
                      </div>
                      <span class="line-clamp-1 text-[10.5px] leading-4 text-foreground-disabled">{item.hint}</span>
                    </div>
                  ))}
                </section>

                <ListTable
                  columns={conflictColumns}
                  data={conflicts.value}
                  loading={loading.value}
                  cellSlots={{
                    componentType: ({ row }: { row: KnowledgeConflict }) => (
                      <span class="text-[13px] font-medium text-foreground-emphasis">{row.componentType}</span>
                    ),
                    propPath: ({ row }: { row: KnowledgeConflict }) => (
                      <span class="font-mono text-[11.5px] text-foreground-secondary">{row.propPath}</span>
                    ),
                    types: ({ row }: { row: KnowledgeConflict }) => (
                      <div class="flex flex-col gap-0.5">
                        <div class={compareRowClass}>
                          <span class={declaredTypeClass}>{row.declaredType || '—'}</span>
                          <span class={arrowClass}>→</span>
                          <span class={observedTypeClass}>{row.observedType || '—'}</span>
                        </div>
                        <div class={hintLineClass}>{row.hint}</div>
                      </div>
                    ),
                    sampleCount: ({ row }: { row: KnowledgeConflict }) => (
                      <ElTooltip
                        placement="top"
                        content={Object.entries(row.typeCounts)
                          .map(([type, count]) => `${type}: ${count}`)
                          .join(' · ')}
                      >
                        <span class="tabular-nums text-foreground">{row.sampleCount}</span>
                      </ElTooltip>
                    ),
                    empty: () => (
                      <EmptyState
                        description="契约健康，没有偏差"
                        hint="偏差都修完之后列表就会是空的——这是好状态，不是功能没做好。"
                      />
                    ),
                  }}
                />

                <div class={panelFooterTipClass}>
                  <span class="inline-flex items-center gap-1">
                    <CircleCheck class="size-3.5" />
                    偏差修完列表会变空，列表为空代表契约健康。
                  </span>
                  <span>筛选阈值 minSamples = 3，样本太少不下结论。</span>
                  {conflictMismatch.value ? (
                    <span class="text-warning">
                      统计偏差数（{observation.value?.conflictCount}）与列表条数（{conflicts.value.length}）不一致
                    </span>
                  ) : null}
                </div>
              </>
            ),
          }}
        </ListPanel>
      </TabPanelPage>
    );
  },
});
