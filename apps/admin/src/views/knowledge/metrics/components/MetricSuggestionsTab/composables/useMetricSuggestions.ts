import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, ElNotification } from 'element-plus';
import { useListQuery, type ListFilterOption } from '@/components/list';
import { confirmAction, confirmDanger } from '@/utils/confirm';
import {
  batchCreateMetricsApi,
  batchDeleteMetricSuggestionsApi,
  deleteMetricSuggestionApi,
  getDocumentListApi,
  getMetricDetailApi,
  getMetricSuggestionListApi,
  ignoreMetricSuggestionApi,
  type MetricItem,
  type MetricSuggestionBatchCreateResult,
  type MetricSuggestionBatchDeleteResult,
  type MetricSuggestionStatus,
  type MetricSuggestionVO,
} from '@/api';
import { metricSuggestionColumns } from '../../../../constants';

export interface SuggestionQuery {
  status: MetricSuggestionStatus;
  keyword: string;
  documentId: string;
}

interface UseMetricSuggestionsOptions {
  /** 从上传提示 / 文档详情带进来的来源文档 */
  documentId: () => string;
  onCountChange: () => void;
}

/** 待建指标列表：查询、批量操作与候选详情弹框的状态都收在这里 */
export function useMetricSuggestions(options: UseMetricSuggestionsOptions) {
  const router = useRouter();

  const suggestionList = useListQuery<MetricSuggestionVO, SuggestionQuery>({
    fetcher: (params) => getMetricSuggestionListApi(params),
    initialQuery: () => ({ status: 'pending', keyword: '', documentId: options.documentId() }),
    pageSize: 20,
    immediate: false,
  });

  const documentOptions = ref<ListFilterOption[]>([]);
  const createVisible = ref(false);
  const createTarget = ref<MetricSuggestionVO | null>(null);
  const editVisible = ref(false);
  const editMetric = ref<MetricItem | null>(null);
  const evidenceVisible = ref(false);
  const evidenceRow = ref<MetricSuggestionVO | null>(null);
  const tableRef = ref<any>();
  const selectedRows = ref<MetricSuggestionVO[]>([]);
  const batchCreating = ref(false);
  const batchIgnoring = ref(false);
  const batchDeleting = ref(false);

  const clearSelection = () => {
    selectedRows.value = [];
    tableRef.value?.clearSelection?.();
  };

  const columns = computed(() =>
    metricSuggestionColumns.filter((column) => column.field !== 'status' || suggestionList.query.status !== 'pending'),
  );

  const loadDocumentOptions = async (keyword = '') => {
    try {
      const { list } = await getDocumentListApi({
        page: 1,
        pageSize: 20,
        keyword: keyword.trim() || undefined,
      });
      const options: ListFilterOption[] = list.map((document) => ({
        label: document.title,
        value: document.id,
      }));
      // 远程搜索换了一批 options 时，当前已选项必须保留，否则下拉会显示成原始 ID
      const selected = suggestionList.query.documentId;
      const selectedOption =
        documentOptions.value.find((option) => option.value === selected) ??
        (selected ? { label: selected, value: selected } : null);
      if (selectedOption && !options.some((option) => option.value === selected)) {
        options.unshift(selectedOption);
      }
      documentOptions.value = options;
    } catch {
      /* 文档下拉是筛选用，加载失败不影响候选列表 */
    }
  };

  /** 列表回填了 documentTitle 时补齐下拉标签，避免 URL 带 documentId 进入时只显示 ID */
  const syncDocumentOptionFromRows = () => {
    const selected = suggestionList.query.documentId;
    if (!selected || documentOptions.value.some((option) => option.value === selected)) return;
    const row = suggestionList.list.value.find((item) => item.documentId === selected);
    if (!row?.documentTitle) return;
    documentOptions.value = [{ label: row.documentTitle, value: selected }, ...documentOptions.value];
  };

  const reload = async () => {
    clearSelection();
    await suggestionList.load();
    syncDocumentOptionFromRows();
  };

  const search = async () => {
    clearSelection();
    await suggestionList.search();
    syncDocumentOptionFromRows();
  };

  const reset = async () => {
    Object.assign(suggestionList.query, {
      status: 'pending',
      keyword: '',
      documentId: options.documentId(),
    } satisfies SuggestionQuery);
    await search();
  };

  const changePage = async (page: number, pageSize: number) => {
    clearSelection();
    await suggestionList.changePage(page, pageSize);
    syncDocumentOptionFromRows();
  };

  onMounted(() => {
    void reload();
    void loadDocumentOptions();
  });

  watch(options.documentId, (value) => {
    if (suggestionList.query.documentId === value) return;
    suggestionList.query.documentId = value;
    void search();
  });

  const handleActivated = () => {
    void reload();
    void loadDocumentOptions();
    options.onCountChange();
  };

  const openCreate = (row: MetricSuggestionVO) => {
    createTarget.value = row;
    createVisible.value = true;
  };

  const openMetricEdit = async (metricId?: string | null) => {
    if (!metricId) return;
    try {
      editMetric.value = await getMetricDetailApi(metricId);
      editVisible.value = true;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const handleCreated = async (result: MetricSuggestionVO) => {
    await reload();
    options.onCountChange();
    if (!result.metricId) return;
    ElNotification({
      title: '已创建为草稿指标',
      message: '补全口径并把状态改为「生效」后才会进入 AI 规划，点击这里去补口径。',
      type: 'success',
      duration: 10_000,
      onClick: () => {
        void openMetricEdit(result.metricId);
      },
    });
  };

  /** 候选已不是 pending（别人先创建 / 忽略了）时，刷新列表把当前行状态拉正 */
  const handleStale = async () => {
    await reload();
    options.onCountChange();
  };

  const businessCodeOf = (error: unknown): number | null => {
    const candidate = error as { code?: unknown; data?: { code?: unknown } } | null;
    const code = Number(candidate?.data?.code ?? candidate?.code);
    return Number.isFinite(code) ? code : null;
  };

  const messageOf = (error: unknown): string => {
    const candidate = error as { message?: unknown; data?: { message?: unknown } } | null;
    return String(candidate?.data?.message ?? candidate?.message ?? '请求失败');
  };

  const handleIgnore = async (row: MetricSuggestionVO) => {
    const confirmed = await confirmAction(`忽略后所有人在「待建指标」里都不会再看到「${row.name}」，确定吗？`, {
      title: '忽略候选',
      confirmText: '忽略',
      type: 'warning',
    });
    if (!confirmed) return;
    try {
      await ignoreMetricSuggestionApi(row.id);
      ElMessage.success('已忽略');
      await reload();
      options.onCountChange();
    } catch (error) {
      // 1100 / 1200：候选已消失或已被别人建成指标，刷新后它会从待建列表移除
      const code = businessCodeOf(error);
      if (code === 1100 || code === 1200) await handleStale();
    }
  };

  const suggestionNameOf = (rows: MetricSuggestionVO[], suggestionId: string) =>
    rows.find((row) => row.id === suggestionId)?.name ?? suggestionId;

  const showBatchResult = (title: string, summary: string, lines: string[]) => {
    ElMessageBox.alert(
      h('div', { class: 'flex flex-col gap-2' }, [
        h('div', { class: 'text-[12px] leading-5 text-foreground' }, summary),
        lines.length
          ? h(
              'div',
              {
                class: 'max-h-60 overflow-auto whitespace-pre-line text-[12px] leading-5 text-foreground-secondary',
              },
              lines.join('\n'),
            )
          : null,
      ]),
      title,
      { confirmButtonText: '知道了' },
    ).catch(() => undefined);
  };

  // 批量忽略没有批量接口，只能并发逐条调用；限制并发避免一次打满浏览器连接数
  const runWithConcurrency = async <T>(items: T[], limit: number, worker: (item: T) => Promise<void>) => {
    let cursor = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const item = items[cursor];
        cursor += 1;
        await worker(item);
      }
    });
    await Promise.all(runners);
  };

  const handleBatchCreate = async () => {
    const rows = selectedRows.value;
    if (!rows.length) return;
    if (rows.length > 50) {
      ElMessage.warning('一次最多批量创建 50 个候选，请减少选择');
      return;
    }
    const confirmed = await confirmAction(
      `将把选中的 ${rows.length} 个候选创建为草稿指标，并自动关联来源文档。创建后仍需补全口径并启用。确定继续吗？`,
      { title: '批量创建指标', confirmText: '批量创建' },
    );
    if (!confirmed) return;
    batchCreating.value = true;
    try {
      const result: MetricSuggestionBatchCreateResult = await batchCreateMetricsApi(rows.map((row) => row.id));
      await reload();
      options.onCountChange();
      const summary = `成功创建 ${result.created.length} 个，跳过 ${result.skipped.length} 个（已创建），失败 ${result.failed.length} 个。`;
      const lines = [
        ...result.skipped.map((item) => `${suggestionNameOf(rows, item.suggestionId)}：${item.reason}`),
        ...result.failed.map((item) => `${suggestionNameOf(rows, item.suggestionId)}：${item.message}`),
      ];
      if (lines.length) showBatchResult('批量创建结果', summary, lines);
      else ElMessage.success(summary);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      batchCreating.value = false;
    }
  };

  const handleBatchIgnore = async () => {
    const pendingRows = selectedRows.value.filter((row) => row.status === 'pending');
    let skipped = selectedRows.value.length - pendingRows.length;
    if (!pendingRows.length) {
      ElMessage.warning('选中的候选都不是待建状态，无法忽略');
      return;
    }
    const confirmed = await confirmAction(
      `忽略后所有人在「待建指标」里都不会再看到这 ${pendingRows.length} 个候选，确定吗？`,
      { title: '批量忽略候选', confirmText: '忽略', type: 'warning' },
    );
    if (!confirmed) return;
    batchIgnoring.value = true;
    let ignored = 0;
    const failures: string[] = [];
    try {
      await runWithConcurrency(pendingRows, 5, async (row) => {
        try {
          await ignoreMetricSuggestionApi(row.id);
          ignored += 1;
        } catch (error) {
          // 1100 / 1200：候选已被别人处理，忽略不了不算失败
          const code = businessCodeOf(error);
          if (code === 1100 || code === 1200) {
            skipped += 1;
            return;
          }
          failures.push(`${row.name}：${messageOf(error)}`);
        }
      });
      await reload();
      options.onCountChange();
      const summary = `已忽略 ${ignored} 个${skipped ? `，跳过 ${skipped} 个（已创建或已处理）` : ''}${
        failures.length ? `，失败 ${failures.length} 个` : ''
      }。`;
      if (failures.length) showBatchResult('批量忽略结果', summary, failures);
      else if (skipped) ElMessage.warning(summary);
      else ElMessage.success(summary);
    } finally {
      batchIgnoring.value = false;
    }
  };

  const handleBatchDelete = async () => {
    const rows = selectedRows.value;
    if (!rows.length) return;
    if (rows.length > 100) {
      ElMessage.warning('一次最多移除 100 个候选，请减少选择');
      return;
    }
    const confirmed = await confirmDanger(
      `移除后这 ${rows.length} 个候选会从列表消失，且同一文档重新抽取时不会再生成同名候选。确定移除吗？`,
      { title: '批量移除候选', confirmText: '移除' },
    );
    if (!confirmed) return;
    batchDeleting.value = true;
    try {
      const result: MetricSuggestionBatchDeleteResult = await batchDeleteMetricSuggestionsApi(
        rows.map((row) => row.id),
      );
      await reload();
      options.onCountChange();
      const summary = `已移除 ${result.deleted} 个${
        result.skipped.length ? `，跳过 ${result.skipped.length} 个（已创建指标不能移除）` : ''
      }${result.failed.length ? `，失败 ${result.failed.length} 个` : ''}。`;
      const lines = result.failed.map((item) => `${suggestionNameOf(rows, item.suggestionId)}：${item.message}`);
      if (lines.length) showBatchResult('批量移除结果', summary, lines);
      else if (result.skipped.length) ElMessage.warning(summary);
      else ElMessage.success(summary);
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      batchDeleting.value = false;
    }
  };

  const handleDelete = async (row: MetricSuggestionVO) => {
    const confirmed = await confirmDanger(
      `移除后该候选会从列表消失，且同一文档重新抽取时不会再生成「${row.name}」。确定移除吗？`,
      { title: '移除候选', confirmText: '移除' },
    );
    if (!confirmed) return;
    try {
      await deleteMetricSuggestionApi(row.id);
      ElMessage.success('已移除');
      await reload();
      options.onCountChange();
    } catch (error) {
      const code = businessCodeOf(error);
      if (code === 1100 || code === 1200) await handleStale();
    }
  };

  const openEvidence = (row: MetricSuggestionVO) => {
    evidenceRow.value = row;
    evidenceVisible.value = true;
  };

  const createFromEvidence = () => {
    const row = evidenceRow.value;
    if (!row) return;
    evidenceVisible.value = false;
    openCreate(row);
  };

  const openDocument = (row: MetricSuggestionVO) => {
    router.push({ path: '/admin/knowledge/documents', query: { documentId: row.documentId } });
  };

  const openSourceDocument = () => {
    const row = evidenceRow.value;
    if (!row) return;
    evidenceVisible.value = false;
    openDocument(row);
  };

  return {
    suggestionList,
    documentOptions,
    createVisible,
    createTarget,
    editVisible,
    editMetric,
    evidenceVisible,
    evidenceRow,
    tableRef,
    selectedRows,
    batchCreating,
    batchIgnoring,
    batchDeleting,
    columns,
    loadDocumentOptions,
    reload,
    search,
    reset,
    changePage,
    handleActivated,
    openCreate,
    openMetricEdit,
    handleCreated,
    handleStale,
    handleIgnore,
    handleBatchCreate,
    handleBatchIgnore,
    handleBatchDelete,
    handleDelete,
    openEvidence,
    createFromEvidence,
    openSourceDocument,
    openDocument,
  };
}

export type MetricSuggestionsState = ReturnType<typeof useMetricSuggestions>;
