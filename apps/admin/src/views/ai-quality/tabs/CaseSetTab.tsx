import { computed, defineComponent, onMounted, ref, type PropType } from 'vue';
import { ElMessage, ElMessageBox, ElOption, ElSelect, ElTag, ElTooltip } from 'element-plus';
import ClipboardList from '~icons/lucide/clipboard-list';
import RefreshCw from '~icons/lucide/refresh-cw';
import ShieldCheck from '~icons/lucide/shield-check';
import TriangleAlert from '~icons/lucide/triangle-alert';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { activateCaseSetApi, getActiveCaseSetApi, listCaseSetsApi, type AiEvalApi } from '@/api';
import { Button, TabPanelPage } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import { ListPanel, ListTable, countChipClass, countChipValueClass } from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import { countAssertions } from '../caseAssertions';
import CaseSetDetailDialog from '../components/CaseSetDetailDialog';
import {
  kpiStripCellClass,
  kpiStripClass4,
  kpiStripValueClass,
  panelFooterTipClass,
  panelSectionClass,
} from '../styles';
import { cn } from '@/utils/cn';

const EVAL_PERMISSION = 'ai:eval:manage';
const gapItemClass = 'flex gap-1.5 text-[11.5px] leading-4.5 text-foreground-secondary';

const caseColumns: ITableColumn[] = [
  { field: 'id', title: '用例', width: 110, slots: { default: 'id' } },
  { field: 'name', title: '名称', minWidth: 130, slots: { default: 'name' } },
  { field: 'category', title: '分类', width: 110, slots: { default: 'category' } },
  { field: 'prompt', title: '需求原文', minWidth: 320, slots: { default: 'prompt' } },
  { field: 'requiredTypes', title: '要求组件', minWidth: 220, slots: { default: 'requiredTypes' } },
  { field: 'assertions', title: '断言', width: 80, align: 'right', slots: { default: 'assertions' } },
];

/**
 * 评测用例：基线漂移的结论（稳定 / 破坏性）只有知道「拿哪些用例测的」才有意义。
 *
 * 这个页签回答三个问题：当前生效版本是什么、每条用例在测什么（完整 expect 断言）、
 * 以及哪些失败是**已知缺口**、不算 bug。
 */
export default defineComponent({
  name: 'AiQualityCaseSetTab',
  props: {
    /** 父级传入的分段控件：放在标题位，避免标题与分段各占一行 */
    titleExtra: { type: Function as PropType<() => any>, default: undefined },
    /** 面板级操作条（跑评测）：渲染在标题下方、内容上方 */
    bannerExtra: { type: Function as PropType<() => any>, default: undefined },
  },
  setup(props) {
    const active = ref<AiEvalApi.EvalCaseSet | null>(null);
    const versions = ref<AiEvalApi.EvalCaseSetSummary[]>([]);
    const loading = ref(false);
    const switching = ref('');
    const selectedVersion = ref('');
    const detailVisible = ref(false);
    const selectedSample = ref<AiEvalApi.EvalCaseSample | null>(null);
    /** 已知缺口有十几条，默认收起，否则把用例表挤成一行 */
    const gapsExpanded = ref(false);

    const canManage = computed(() => hasAuth(EVAL_PERMISSION));

    const load = async () => {
      loading.value = true;
      try {
        // 两个请求互不阻塞：版本列表失败时仍应能看当前用例集
        const [activeResult, listResult] = await Promise.allSettled([getActiveCaseSetApi(), listCaseSetsApi()]);
        active.value = activeResult.status === 'fulfilled' ? activeResult.value : null;
        versions.value = listResult.status === 'fulfilled' ? listResult.value : [];
        selectedVersion.value = active.value?.version ?? versions.value[0]?.version ?? '';
      } finally {
        loading.value = false;
      }
    };

    onMounted(load);

    const categories = computed(() => {
      const set = new Set((active.value?.samples ?? []).map((sample) => sample.category).filter(Boolean));
      return set.size;
    });

    const openSample = (sample: AiEvalApi.EvalCaseSample) => {
      selectedSample.value = sample;
      detailVisible.value = true;
    };

    /** 切换生效版本会改变后续所有评测与生成注入的用例基线，必须二次确认 */
    const activate = async () => {
      const version = selectedVersion.value;
      if (!version || version === active.value?.version) {
        ElMessage.warning('请选择与当前生效版本不同的版本');
        return;
      }
      const target = versions.value.find((item) => item.version === version);
      try {
        await ElMessageBox.confirm(
          `切换后，后续评测与生成注入都会以「${version}」（${target?.sampleCount ?? '?'} 条用例）为基线。\n旧基线记录不会删除，仍可在基线漂移里查看。`,
          '切换生效用例集',
          { type: 'warning', confirmButtonText: '确认切换', cancelButtonText: '取消' },
        );
      } catch {
        return;
      }
      switching.value = version;
      try {
        await activateCaseSetApi(version);
        ElMessage.success(`已切换到 ${version}`);
        await load();
      } finally {
        switching.value = '';
      }
    };

    const rows = computed(() => active.value?.samples ?? []);

    return () => (
      <TabPanelPage>
        <ListPanel
          title="评测用例"
          description="基线漂移的结论只有知道「拿哪些用例测的」才有意义；这里能看到每条用例的完整断言"
          icon={ClipboardList}
        >
          {{
            titleExtra: () => props.titleExtra?.(),
            banner: () => props.bannerExtra?.(),
            badge: () => (
              <span class={countChipClass}>
                {active.value?.version || '暂无生效版本'} ·{' '}
                <span class={countChipValueClass}>{active.value?.sampleCount ?? 0}</span> 条用例
              </span>
            ),
            actions: () => (
              <Button disabled={loading.value} onClick={load}>
                <RefreshCw class={cn('size-3.5', loading.value && 'animate-spin')} />
                刷新
              </Button>
            ),
            toolbar: () => (
              <div class="flex flex-wrap items-center gap-2.5">
                <ElSelect v-model={selectedVersion.value} placeholder="选择版本" class="w-52!" loading={loading.value}>
                  {versions.value.map((item) => (
                    <ElOption
                      key={item.version}
                      label={`${item.version}（${item.sampleCount} 条）`}
                      value={item.version}
                    >
                      <span class="flex items-center gap-2">
                        <span>{item.version}</span>
                        <span class="text-foreground-disabled">{item.sampleCount} 条</span>
                        {item.active ? (
                          <ElTag size="small" type="success">
                            生效中
                          </ElTag>
                        ) : null}
                      </span>
                    </ElOption>
                  ))}
                </ElSelect>
                {canManage.value ? (
                  <Button
                    type="primary"
                    disabled={
                      loading.value || !selectedVersion.value || selectedVersion.value === active.value?.version
                    }
                    loading={switching.value !== ''}
                    onClick={activate}
                  >
                    切换生效
                  </Button>
                ) : null}
                <span class="text-[11px] leading-4 text-foreground-disabled">
                  导入需要 `ai:eval:manage` 权限，走接口 / 脚本，不在本页做
                </span>
              </div>
            ),
            default: () => (
              <>
                <section class={kpiStripClass4}>
                  {[
                    {
                      key: 'version',
                      label: '生效版本',
                      value: active.value?.version || '—',
                      unit: '',
                      hint: active.value?.active ? '当前评测使用这一版' : '没有标记为生效的版本',
                    },
                    {
                      key: 'samples',
                      label: '用例数',
                      value: String(active.value?.sampleCount ?? 0),
                      unit: '条',
                      hint: `覆盖 ${categories.value} 个分类`,
                    },
                    {
                      key: 'gaps',
                      label: '已知缺口',
                      value: String(active.value?.knownGaps.length ?? 0),
                      unit: '项',
                      hint: '这些失败不计为 bug，见页脚',
                    },
                    {
                      key: 'updated',
                      label: '更新时间',
                      value: active.value?.updatedAt?.slice(0, 10) || '—',
                      unit: '',
                      hint: `导入人 ${active.value?.importedBy || '—'}`,
                    },
                  ].map((item) => (
                    <div key={item.key} class={kpiStripCellClass}>
                      <span class="min-w-0 truncate text-[11.5px] leading-4 text-foreground-secondary">
                        {item.label}
                      </span>
                      <div class="flex items-baseline gap-1">
                        <span class={cn(kpiStripValueClass, item.key === 'version' ? 'text-[16px]' : '')}>
                          {item.value}
                        </span>
                        {item.unit ? (
                          <span class="text-[11.5px] leading-4 text-foreground-secondary">{item.unit}</span>
                        ) : null}
                      </div>
                      <span class="line-clamp-1 text-[10.5px] leading-4 text-foreground-disabled">{item.hint}</span>
                    </div>
                  ))}
                </section>

                {active.value?.purpose ? (
                  <p class="shrink-0 border-b border-border-light bg-background-subtle/40 px-5 py-2.5 text-[11.5px] leading-4.5 text-foreground-secondary">
                    {active.value.purpose}
                  </p>
                ) : null}

                <ListTable
                  columns={caseColumns}
                  data={rows.value}
                  loading={loading.value}
                  onRowClick={openSample}
                  cellSlots={{
                    id: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="font-mono text-[12px] font-medium text-foreground-emphasis">{row.id}</span>
                    ),
                    name: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="text-[13px] text-foreground">{row.name || '—'}</span>
                    ),
                    category: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary">
                        {row.category || '—'}
                      </span>
                    ),
                    prompt: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <ElTooltip content={row.prompt} placement="top" showAfter={600}>
                        <span class="line-clamp-2 text-[12px] leading-4.5 text-foreground-secondary">{row.prompt}</span>
                      </ElTooltip>
                    ),
                    requiredTypes: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="flex flex-wrap items-center gap-1">
                        {row.expect.requiredTypes.slice(0, 6).map((type) => (
                          <span
                            key={type}
                            class="rounded bg-background-subtle px-1.5 py-px font-mono text-[10.5px] text-foreground-secondary"
                          >
                            {type}
                          </span>
                        ))}
                        {row.expect.requiredTypes.length > 6 ? (
                          <span class="text-[10.5px] text-foreground-disabled">
                            +{row.expect.requiredTypes.length - 6}
                          </span>
                        ) : null}
                      </span>
                    ),
                    assertions: ({ row }: { row: AiEvalApi.EvalCaseSample }) => (
                      <span class="tabular-nums text-foreground">{countAssertions(row.expect)}</span>
                    ),
                    empty: () => (
                      <EmptyState
                        description="还没有用例集"
                        hint="用例集需通过 POST /api/ai/eval/cases/import 导入（需 ai:eval:manage）；导入后这里会列出全部用例与断言。"
                      />
                    ),
                  }}
                />

                {active.value?.knownGaps.length ? (
                  <div class={cn(panelFooterTipClass, 'block max-h-[40vh] overflow-y-auto editor-thin-scroll')}>
                    <button
                      type="button"
                      class="mb-1 flex w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 font-[inherit] text-[11.5px] font-medium text-warning"
                      onClick={() => (gapsExpanded.value = !gapsExpanded.value)}
                    >
                      <TriangleAlert class="size-3.5 shrink-0" />
                      已知缺口 {active.value.knownGaps.length} 项（这些失败不计为 bug）
                      <span class="ml-auto shrink-0 text-foreground-disabled">
                        {gapsExpanded.value ? '收起' : '展开'}
                      </span>
                    </button>
                    {gapsExpanded.value ? (
                      <ul class="m-0 flex list-none flex-col gap-1 p-0">
                        {active.value.knownGaps.map((gap, index) => (
                          <li key={index} class={gapItemClass}>
                            <span class="shrink-0 tabular-nums text-foreground-disabled">{index + 1}.</span>
                            <span class="min-w-0 flex-1">{gap}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p class="m-0 line-clamp-2 text-[11px] leading-4 text-foreground-disabled">
                        {active.value.knownGaps[0]}
                      </p>
                    )}
                  </div>
                ) : (
                  <div class={panelFooterTipClass}>
                    <span class="inline-flex items-center gap-1">
                      <ShieldCheck class="size-3.5" />
                      点任意一行查看完整断言；用例集没有声明已知缺口。
                    </span>
                  </div>
                )}
              </>
            ),
          }}
        </ListPanel>

        <CaseSetDetailDialog v-model={detailVisible.value} sample={selectedSample.value} />
      </TabPanelPage>
    );
  },
});
