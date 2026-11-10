import { computed, onMounted, reactive, ref, watch } from 'vue';
import { getEmbeddingStatusApi, searchKnowledgeApi, type EmbeddingStatus, type SearchResult } from '@/api';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { CHUNK_TYPE_LABEL, DOC_TYPE_LABEL, SENSITIVITY_LABEL } from '../../constants';
import { createInitialSearchForm, searchTotalLabel } from '../constants';

/** 知识检索的状态与取数：筛选表单、embedding 降级判定、结果分页、详情弹框 */
export function useKnowledgeSearch() {
  const { modules, options: moduleOptions, moduleName } = useModuleOptions();

  const loading = ref(false);
  const searched = ref(false);
  const result = ref<SearchResult | null>(null);

  const pagination = reactive({ page: 1, total: 0, pageSize: 10 });
  const searchForm = reactive(createInitialSearchForm());

  const detailVisible = ref(false);
  const detailDocumentId = ref('');

  /** 只用来决定「混合」是否可选与提示文案；取不到时不阻塞检索，交给后端降级 */
  const embeddingStatus = ref<EmbeddingStatus | null>(null);
  const hybridUnavailable = computed(() => embeddingStatus.value?.configured === false);

  onMounted(async () => {
    try {
      embeddingStatus.value = await getEmbeddingStatusApi();
    } catch {
      // 状态接口失败不影响检索；requestClient 已提示错误
    }
  });

  watch(hybridUnavailable, (unavailable) => {
    if (unavailable && searchForm.mode === 'hybrid') searchForm.mode = 'keyword';
  });

  const canSearch = computed(() => searchForm.query.trim().length > 0);

  /** 筛选条件散在上方表单里，结果区回显一份，避免忘记自己筛过什么 */
  const activeFilters = computed(() => {
    const labels: string[] = [];
    if (searchForm.moduleId) labels.push(`模块 ${moduleName(searchForm.moduleId)}`);
    if (searchForm.docType) labels.push(`类型 ${DOC_TYPE_LABEL[searchForm.docType]}`);
    if (searchForm.sensitivity.length) {
      labels.push(`密级 ${searchForm.sensitivity.map((value) => SENSITIVITY_LABEL[value]).join(' / ')}`);
    }
    if (searchForm.chunkTypes.length) {
      labels.push(`切块 ${searchForm.chunkTypes.map((value) => CHUNK_TYPE_LABEL[value]).join(' / ')}`);
    }
    return labels;
  });

  const load = async () => {
    if (!canSearch.value) {
      searched.value = true;
      result.value = null;
      return;
    }
    loading.value = true;
    try {
      const hasFilters =
        searchForm.moduleId || searchForm.docType || searchForm.sensitivity.length || searchForm.chunkTypes.length;
      result.value = await searchKnowledgeApi({
        query: searchForm.query.trim(),
        mode: searchForm.mode,
        ...(hasFilters
          ? {
              filters: {
                ...(searchForm.moduleId ? { moduleId: searchForm.moduleId } : {}),
                ...(searchForm.docType ? { docType: searchForm.docType } : {}),
                ...(searchForm.sensitivity.length ? { sensitivity: searchForm.sensitivity } : {}),
                ...(searchForm.chunkTypes.length ? { chunkTypes: searchForm.chunkTypes } : {}),
              },
            }
          : {}),
        page: pagination.page,
        pageSize: pagination.pageSize,
      });
      pagination.total = result.value?.total ?? 0;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      loading.value = false;
      searched.value = true;
    }
  };

  const onSearch = () => {
    pagination.page = 1;
    load();
  };

  const onReset = () => {
    Object.assign(searchForm, createInitialSearchForm());
    if (hybridUnavailable.value) searchForm.mode = 'keyword';
    if (searched.value) onSearch();
  };

  const openDetail = (documentId: string) => {
    detailDocumentId.value = documentId;
    detailVisible.value = true;
  };

  const totalLabel = computed(() => searchTotalLabel(result.value?.mode));
  const semanticUsed = computed(() => result.value?.mode === 'hybrid' && result.value?.vectorUsed === true);

  return {
    modules,
    moduleOptions,
    loading,
    searched,
    result,
    pagination,
    searchForm,
    detailVisible,
    detailDocumentId,
    hybridUnavailable,
    canSearch,
    activeFilters,
    totalLabel,
    semanticUsed,
    load,
    onSearch,
    onReset,
    openDetail,
  };
}
