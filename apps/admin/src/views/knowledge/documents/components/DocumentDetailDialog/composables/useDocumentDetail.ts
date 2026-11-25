import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import { ApiError } from '@free-code/utils';
import { copyText } from '@free-code/ui';
import {
  deleteDocumentApi,
  deleteLinkApi,
  getDocumentChunksApi,
  getDocumentContentApi,
  getDocumentDetailApi,
  getDocumentVersionsApi,
  getLinksApi,
  getMetricSuggestionListApi,
  rebuildMetricSuggestionsApi,
  type DocumentChunk,
  type DocumentDetail,
  type DocumentVersion,
  type LinkItem,
  type MetricSuggestionVO,
} from '@/api';
import { confirmAction, confirmAndRemove, confirmDanger } from '@/utils/confirm';
import { submitKnowledgeTask } from '../../../../submitTask';
import type { DocumentFormMode } from '../../DocumentFormDialog';
import { SECTION_META, type DocumentSectionKey } from '../constants';
import { resolvePageCount } from '../../../pageCount';

/**
 * 详情面板默认每页条数。切块动辄上百条、每条还有大段正文，
 * 10 条一页既翻得碎，也容易被误读成「只有 10 条」。
 */
const DETAIL_PAGE_SIZE = 20;

interface UseDocumentDetailOptions {
  visible: () => boolean;
  documentId: () => string;
  modules: () => ModuleItem[];
  onChanged: () => void;
  /** 文档删除成功后由组合层关闭详情弹框 */
  onDeleted: () => void;
}

/** 文档详情的数据与动作：弹框、面板只负责按分区渲染，不再各自持有请求状态 */
export function useDocumentDetail(options: UseDocumentDetailOptions) {
  const loading = ref(false);
  const detail = ref<DocumentDetail | null>(null);
  /** 详情接口回 1003：要显示「无权限查看」而不是「文档不存在」，两者对用户的下一步完全不同 */
  const forbidden = ref(false);
  const activeSection = ref<DocumentSectionKey>('overview');
  const links = ref<LinkItem[]>([]);
  const linksLoading = ref(false);
  const linkChunks = ref<DocumentChunk[]>([]);
  /** 切块正文默认折叠，长文本按需展开 */
  const expandedChunkIds = ref<Set<string>>(new Set());
  const embeddingRebuilding = ref(false);
  /** 原页预览：只有 OCR 文档才有原件（currentVersion.hasOriginal） */
  const originalVisible = ref(false);
  const originalPage = ref(0);

  const versionState = reactive({
    list: [] as DocumentVersion[],
    total: 0,
    page: 1,
    pageSize: 10,
    loading: false,
  });
  const chunkState = reactive({
    list: [] as DocumentChunk[],
    total: 0,
    page: 1,
    pageSize: DETAIL_PAGE_SIZE,
    loading: false,
    version: undefined as number | undefined,
  });
  /** 原文按需加载：loadedKey 记录已取的「文档 + 版本」，切版本或换文档才重新请求 */
  const contentState = reactive({
    version: undefined as number | undefined,
    text: '',
    loading: false,
    loadedKey: '',
    view: 'preview' as 'preview' | 'source',
  });
  /** 文档详情这一栏只看 pending：created / ignored 属于结论态，去指标管理的待建页签看 */
  const suggestionState = reactive({
    list: [] as MetricSuggestionVO[],
    total: 0,
    page: 1,
    pageSize: DETAIL_PAGE_SIZE,
    loading: false,
  });
  const suggestionRebuilding = ref(false);

  const formVisible = ref(false);
  const formMode = ref<DocumentFormMode>('create');
  const uploadVisible = ref(false);
  const linkVisible = ref(false);
  const linkKind = ref<'page' | 'metric'>('page');

  const title = computed(() => detail.value?.title || '文档详情');

  /** OCR 解析出的文档：parserVersion 形如 `ocr-v1-xxxxxxxx` */
  const isOcrDocument = computed(() => Boolean(detail.value?.currentVersion?.parserVersion?.startsWith('ocr-v1-')));

  /**
   * 「共 N 页」：同步 OCR 的 `pageCount` 是 null，退回用当前页切块的 pageEnd 最大值兜底；
   * 两处都没有就不显示页数，而不是显示 0。
   */
  const pageCount = computed(() =>
    resolvePageCount(
      detail.value?.currentVersion?.pageCount,
      chunkState.list.map((chunk) => chunk.pageEnd),
    ),
  );

  const canViewOriginal = computed(() => detail.value?.currentVersion?.hasOriginal === true);

  const openOriginal = (page = 0) => {
    originalPage.value = page;
    originalVisible.value = true;
  };

  const moduleName = (id: string | null | undefined) =>
    id ? options.modules().find((module) => module.id === id)?.name || id : '全局';

  /** 来源详情：upload=文件名，confluence=空间/pageId；manual 与 api 没有额外信息 */
  const sourceDetail = computed(() => {
    const item = detail.value;
    if (!item) return '';
    if (item.sourceType === 'upload') return item.sourceRef || '';
    if (item.sourceType === 'confluence') return [item.sourceSpace, item.sourceRef].filter(Boolean).join(' / ');
    // 语雀只有 namespace 可展示：docId 在 sourceRef 里，但没有 slug 拼不出原文链接
    if (item.sourceType === 'yuque') return item.sourceSpace || '';
    return '';
  });

  const sections = computed(() =>
    SECTION_META.map((section) => ({
      ...section,
      count:
        section.key === 'versions'
          ? versionState.total
          : section.key === 'chunks'
            ? chunkState.total
            : section.key === 'links'
              ? links.value.length
              : section.key === 'suggestions'
                ? suggestionState.total
                : undefined,
    })),
  );

  const loadLinks = async () => {
    if (!options.documentId()) return;
    linksLoading.value = true;
    try {
      links.value = await getLinksApi({ sourceType: 'document', sourceId: options.documentId() });
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      linksLoading.value = false;
    }
  };

  const loadVersions = async () => {
    if (!options.documentId()) return;
    versionState.loading = true;
    try {
      const { list, total } = await getDocumentVersionsApi({
        documentId: options.documentId(),
        page: versionState.page,
        pageSize: versionState.pageSize,
      });
      versionState.list = list;
      versionState.total = total;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      versionState.loading = false;
    }
  };

  const loadChunks = async () => {
    if (!options.documentId()) return;
    chunkState.loading = true;
    try {
      const { list, total } = await getDocumentChunksApi({
        documentId: options.documentId(),
        version: chunkState.version,
        page: chunkState.page,
        pageSize: chunkState.pageSize,
      });
      chunkState.list = list;
      chunkState.total = total;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      chunkState.loading = false;
    }
  };

  const loadSuggestions = async () => {
    if (!options.documentId()) return;
    suggestionState.loading = true;
    try {
      const { list, total } = await getMetricSuggestionListApi({
        documentId: options.documentId(),
        status: 'pending',
        page: suggestionState.page,
        pageSize: suggestionState.pageSize,
      });
      suggestionState.list = list;
      suggestionState.total = total;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      suggestionState.loading = false;
    }
  };

  const loadContent = async () => {
    if (!options.documentId() || !detail.value) return;
    const version = contentState.version ?? detail.value.currentVersion?.version;
    const key = `${options.documentId()}:${version ?? 'current'}`;
    if (contentState.loadedKey === key) return;
    contentState.loading = true;
    try {
      contentState.text = await getDocumentContentApi({ documentId: options.documentId(), version });
      contentState.loadedKey = key;
    } catch (error) {
      contentState.text = '';
      contentState.loadedKey = '';
      // body 模式下业务失败不会经过全局提示，只有 ApiError 需要自己弹
      if (error instanceof ApiError) ElMessage.error(error.message);
    } finally {
      contentState.loading = false;
    }
  };

  const copyContent = async () => {
    if (!contentState.text) return;
    const copied = await copyText(contentState.text);
    if (copied) ElMessage.success('已复制 Markdown');
    else ElMessage.warning('复制失败，请手动选择文本');
  };

  const loadDetail = async () => {
    if (!options.documentId()) return;
    loading.value = true;
    forbidden.value = false;
    try {
      detail.value = await getDocumentDetailApi(options.documentId());
      versionState.page = 1;
      chunkState.page = 1;
      originalVisible.value = false;
      suggestionState.page = 1;
      chunkState.version = detail.value?.currentVersion?.version;
      if (contentState.version == null) contentState.version = detail.value?.currentVersion?.version;
      await Promise.all([loadVersions(), loadChunks(), loadLinks(), loadSuggestions()]);
    } catch (error) {
      if (error instanceof ApiError && error.code === 1003) {
        detail.value = null;
        forbidden.value = true;
      }
    } finally {
      loading.value = false;
    }
  };

  watch(
    () => [options.visible(), options.documentId()] as const,
    ([visible]) => {
      if (!visible || !options.documentId()) return;
      activeSection.value = 'overview';
      detail.value = null;
      links.value = [];
      expandedChunkIds.value = new Set();
      contentState.version = undefined;
      contentState.text = '';
      contentState.loadedKey = '';
      contentState.view = 'preview';
      loadDetail();
    },
  );

  // 原文按需拉取：切到该分区或切换版本时才请求，不随详情一起加载整篇正文
  watch([activeSection, () => contentState.version], ([section]) => {
    if (section === 'content') loadContent();
  });

  const openForm = (mode: DocumentFormMode) => {
    if (!detail.value) return;
    formMode.value = mode;
    formVisible.value = true;
  };

  const openLink = async (kind: 'page' | 'metric') => {
    linkKind.value = kind;
    linkChunks.value = [];
    if (kind === 'metric') {
      try {
        const { list } = await getDocumentChunksApi({
          documentId: options.documentId(),
          page: 1,
          pageSize: 200,
        });
        linkChunks.value = list;
      } catch {
        /* 证据切块可选，加载失败不阻塞关联 */
      }
    }
    linkVisible.value = true;
  };

  const handleSaved = () => {
    loadDetail();
    options.onChanged();
  };

  /** 版本行直接跳到切块分区并锁定该版本，省去先切分区再选版本 */
  const showChunksOf = (version: number) => {
    chunkState.version = version;
    chunkState.page = 1;
    activeSection.value = 'chunks';
    loadChunks();
  };

  const toggleChunk = (chunkId: string) => {
    const next = new Set(expandedChunkIds.value);
    if (next.has(chunkId)) next.delete(chunkId);
    else next.add(chunkId);
    expandedChunkIds.value = next;
  };

  const copyChunk = async (chunk: DocumentChunk) => {
    const copied = await copyText(chunk.text);
    if (copied) ElMessage.success('已复制切块文本');
    else ElMessage.warning('复制失败，请手动选择文本');
  };

  const changeVersionPage = (page: number) => {
    versionState.page = page;
    loadVersions();
  };

  const changeChunkPage = (page: number) => {
    chunkState.page = page;
    loadChunks();
  };

  const changeSuggestionPage = (page: number) => {
    suggestionState.page = page;
    loadSuggestions();
  };

  /** 换每页条数等同于回到第一页：否则 page 会超出新的总页数，界面直接空掉 */
  const changeChunkPageSize = (size: number) => {
    chunkState.pageSize = size;
    chunkState.page = 1;
    loadChunks();
  };

  const changeSuggestionPageSize = (size: number) => {
    suggestionState.pageSize = size;
    suggestionState.page = 1;
    loadSuggestions();
  };

  const changeVersionPageSize = (size: number) => {
    versionState.pageSize = size;
    versionState.page = 1;
    loadVersions();
  };

  const handleReindex = async () => {
    if (!detail.value) return;
    const confirmed = await confirmAction('重建会删除该版本现有切块并按原文重新切块，版本号不变。继续？', {
      title: '重建索引',
      confirmText: '重建',
    });
    if (!confirmed) return;
    try {
      await submitKnowledgeTask(
        {
          taskType: 'document_reindex',
          bizId: detail.value.id,
          payload: { version: detail.value.currentVersion?.version },
        },
        { successText: '已提交重建任务' },
      );
      options.onChanged();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  /** 重建切块会先删掉旧切块，已有向量随之作废，必须按强制重建处理 */
  const handleRebuildEmbedding = async () => {
    if (!detail.value || embeddingRebuilding.value) return;
    const version = chunkState.version ?? detail.value.currentVersion?.version;
    if (!version) return;
    const confirmed = await confirmDanger(
      `将为版本 v${version} 的切块重建向量：已向量化的切块会被覆盖并重新调用上游，可能消耗额度。`,
      { title: '重建向量', confirmText: '重建', type: 'warning' },
    );
    if (!confirmed) return;
    embeddingRebuilding.value = true;
    try {
      await submitKnowledgeTask(
        {
          taskType: 'embedding_rebuild',
          bizId: detail.value.id,
          payload: { documentId: detail.value.id, version, force: true },
        },
        { successText: '已提交向量重建任务' },
      );
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      embeddingRebuilding.value = false;
    }
  };

  /** 老文档不会自动补候选，重新抽取只刷新待建态，已创建 / 已忽略保持原结论 */
  const handleRebuildSuggestions = async () => {
    if (!detail.value || suggestionRebuilding.value) return;
    const confirmed = await confirmAction(
      '将按当前版本正文重新识别候选指标：已有待建候选会刷新，已创建 / 已忽略的保持不变。继续？',
      { title: '重新抽取指标', confirmText: '重新抽取' },
    );
    if (!confirmed) return;
    suggestionRebuilding.value = true;
    try {
      const result = await rebuildMetricSuggestionsApi(detail.value.id, detail.value.currentVersion?.version);
      ElMessage.success(`抽取完成：新增 ${result.created} 个，更新 ${result.updated} 个`);
      suggestionState.page = 1;
      await loadSuggestions();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      suggestionRebuilding.value = false;
    }
  };

  const removeDocument = () => {
    const current = detail.value;
    if (!current) return;
    return confirmAndRemove({
      message: `确定删除文档「${current.title}」吗？关联记录会保留但标记失效。`,
      remove: () => deleteDocumentApi(current.id),
      onSuccess: () => {
        options.onChanged();
        options.onDeleted();
      },
    });
  };

  const handleDeleteLink = async (link: LinkItem) => {
    const confirmed = await confirmAction(`确定解除与「${link.targetName || link.targetId}」的关联吗？`, {
      title: '解除关联',
      confirmText: '解除',
    });
    if (!confirmed) return;
    try {
      await deleteLinkApi(link.id);
      ElMessage.success('已解除');
      loadLinks();
      options.onChanged();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  return {
    loading,
    detail,
    forbidden,
    activeSection,
    links,
    linksLoading,
    title,
    sourceDetail,
    sections,
    moduleName,
    versionState,
    chunkState,
    contentState,
    suggestionState,
    expandedChunkIds,
    embeddingRebuilding,
    originalVisible,
    originalPage,
    pageCount,
    isOcrDocument,
    canViewOriginal,
    openOriginal,
    suggestionRebuilding,
    formVisible,
    formMode,
    uploadVisible,
    linkVisible,
    linkKind,
    linkChunks,
    loadDetail,
    loadVersions,
    loadChunks,
    loadSuggestions,
    loadLinks,
    copyContent,
    openForm,
    openLink,
    handleSaved,
    showChunksOf,
    toggleChunk,
    copyChunk,
    changeVersionPage,
    changeVersionPageSize,
    changeChunkPage,
    changeChunkPageSize,
    changeSuggestionPage,
    changeSuggestionPageSize,
    handleReindex,
    handleRebuildEmbedding,
    handleRebuildSuggestions,
    removeDocument,
    handleDeleteLink,
  };
}

export type DocumentDetailState = ReturnType<typeof useDocumentDetail>;
