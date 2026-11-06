import { computed, defineComponent, onMounted, reactive, ref, watch } from 'vue';
import { ElAlert, ElRadioButton, ElRadioGroup, ElTag } from 'element-plus';
import { Search } from '@element-plus/icons-vue';
import LucideSearch from '~icons/lucide/search';
import {
  getEmbeddingStatusApi,
  searchKnowledgeApi,
  type EmbeddingStatus,
  type KnowledgeChunkType,
  type KnowledgeDocType,
  type KnowledgeSearchMode,
  type KnowledgeSensitivity,
  type SearchHit,
  type SearchResult,
} from '@/api';
import { Button, Page, Pagination } from '@free-code/ui';
import {
  ListFilters,
  ListPanel,
  countChipClass,
  countChipValueClass,
  listFooterClass,
  mutedClass,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
import {
  CHUNK_TYPE_LABEL,
  CHUNK_TYPE_OPTIONS,
  CHUNK_TYPE_TAG,
  DOC_TYPE_LABEL,
  DOC_TYPE_OPTIONS,
  SENSITIVITY_LABEL,
  SENSITIVITY_TAG,
  SEARCH_SENSITIVITY_OPTIONS,
} from '../constants';
import { rankBadgeClass, resultCardClass, sectionHintClass, sectionTitleClass } from '../styles';
import { splitHighlights } from '../utils';
import DocumentDetailDialog from '../documents/components/DocumentDetailDialog';

const createInitialForm = () => ({
  query: '',
  /** 默认混合；embedding 未配置时会被降级成关键词，见 hybridUnavailable */
  mode: 'hybrid' as KnowledgeSearchMode,
  moduleId: '',
  docType: '' as KnowledgeDocType | '',
  sensitivity: [] as KnowledgeSensitivity[],
  chunkTypes: [] as KnowledgeChunkType[],
});

const MODE_LABEL: Record<string, string> = { keyword: '关键词', hybrid: '混合' };

/** 混合检索的 total 是融合后的候选数（后端上限 100），不是全量命中数 */
const HYBRID_CANDIDATE_LIMIT = 100;

export default defineComponent({
  name: 'KnowledgeSearch',
  setup() {
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

    const loading = ref(false);
    const searched = ref(false);
    const result = ref<SearchResult | null>(null);

    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });
    const searchForm = reactive(createInitialForm());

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
      Object.assign(searchForm, createInitialForm());
      if (hybridUnavailable.value) searchForm.mode = 'keyword';
      if (searched.value) onSearch();
    };

    const openDetail = (hit: SearchHit) => {
      detailDocumentId.value = hit.documentId;
      detailVisible.value = true;
    };

    const openDocument = (documentId: string) => {
      detailDocumentId.value = documentId;
      detailVisible.value = true;
    };

    const renderSnippet = (hit: SearchHit) => (
      <p class="m-0 whitespace-pre-wrap wrap-break-word text-[13px] leading-6 text-foreground">
        {splitHighlights(hit.snippet, hit.highlights).map((segment, index) =>
          segment.hit ? (
            <mark key={index} class="rounded-xs bg-warning/25 px-0.5 text-foreground-emphasis">
              {segment.text}
            </mark>
          ) : (
            <span key={index}>{segment.text}</span>
          ),
        )}
      </p>
    );

    const renderHit = (hit: SearchHit, index: number) => (
      <div key={hit.chunkId} class={resultCardClass}>
        <div class="mb-1.5 flex flex-wrap items-center gap-2">
          <span class={rankBadgeClass}>{index + 1}</span>
          <button
            type="button"
            class="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-primary hover:underline"
            onClick={() => openDetail(hit)}
          >
            {hit.documentTitle}
          </button>
          <ElTag size="small" type={CHUNK_TYPE_TAG[hit.chunkType] || 'info'}>
            {CHUNK_TYPE_LABEL[hit.chunkType] || hit.chunkType}
          </ElTag>
          <ElTag size="small" type={SENSITIVITY_TAG[hit.sensitivity] || 'info'}>
            {SENSITIVITY_LABEL[hit.sensitivity] || hit.sensitivity}
          </ElTag>
          <span class={mutedClass}>
            {hit.documentCode} · v{hit.version} · #{hit.chunkNo}
          </span>
          <span class="flex-1" />
          <span class={mutedClass}>score {hit.score?.toFixed?.(4) ?? hit.score}</span>
        </div>
        {hit.headingPath ? <div class="mb-1 text-[11px] text-foreground-secondary">{hit.headingPath}</div> : null}
        {renderSnippet(hit)}
        <div class="mt-2 flex flex-wrap items-center gap-2">
          {hit.metricCodes?.map((code) => (
            <ElTag key={code} size="small" type="warning">
              {code}
            </ElTag>
          ))}
          <span class="flex-1" />
          <Button size="small" link type="primary" onClick={() => openDetail(hit)}>
            <Search />
            查看文档
          </Button>
        </div>
      </div>
    );

    /** 混合模式下的 total 是候选数，用词必须区分开，否则会被当成全量命中 */
    const totalLabel = computed(() => (result.value?.mode === 'hybrid' ? '候选' : '命中'));
    const semanticUsed = computed(() => result.value?.mode === 'hybrid' && result.value?.vectorUsed === true);
    const hitKeywordsOnly = computed(() => result.value?.mode === 'hybrid' && result.value?.vectorUsed !== true);

    const renderContent = () => {
      if (!searched.value) {
        return (
          <div class="flex h-full flex-col items-center justify-center gap-3 text-center">
            <div class="flex size-12 items-center justify-center rounded-xl bg-linear-to-br from-primary/20 to-primary/5 text-primary ring-1 ring-primary/15">
              <LucideSearch class="text-[22px]" />
            </div>
            <div class="text-[14px] font-medium text-foreground-emphasis">检索需求文档、指标与验收口径</div>
            <div class="max-w-md text-[12px] leading-5 text-foreground-secondary">
              输入自然语言问题或关键词；命中结果会显示来源文档、切块类型与高亮片段，可再用模块 / 密级 /
              切块类型收窄范围。
            </div>
          </div>
        );
      }

      if (!result.value) {
        return (
          <div class="flex h-full items-center justify-center">
            <EmptyState
              description={canSearch.value ? '没有命中结果' : '请输入检索内容'}
              hint={canSearch.value ? '试试更短的关键词，或放宽密级 / 切块类型筛选' : ''}
            />
          </div>
        );
      }

      return (
        <>
          {result.value.fallback ? (
            <ElAlert
              class="mb-3"
              type={hitKeywordsOnly.value ? 'info' : 'warning'}
              show-icon
              closable={false}
              title={hitKeywordsOnly.value ? '语义检索不可用，已退回关键词' : '本次结果存在降级'}
              description={
                hitKeywordsOnly.value
                  ? 'embedding 服务未就绪时只按关键词召回，排序与相关性可能偏低；可联系管理员检查向量化配置。'
                  : '后端返回 fallback=true，结果来自关键词兜底或为空，排序与相关性可能不准。'
              }
            />
          ) : null}

          <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span class="text-[12px] text-foreground-secondary">
              查询「
              <span class="font-medium text-foreground-emphasis">{result.value.query || searchForm.query}</span>」
            </span>
            <span class="text-[12px] text-foreground-secondary">
              {totalLabel.value} <span class="font-medium text-foreground-emphasis">{result.value.total}</span> 条
            </span>
            <ElTag size="small" type="info">
              模式：{MODE_LABEL[result.value.mode] || result.value.mode || '—'}
            </ElTag>
            {result.value.mode === 'hybrid' ? (
              <ElTag size="small" type={semanticUsed.value ? 'success' : 'info'}>
                {semanticUsed.value ? '语义召回' : '关键词兜底'}
              </ElTag>
            ) : null}
            <span class={mutedClass}>第 {pagination.page} 页</span>
            {activeFilters.value.map((label) => (
              <ElTag key={label} size="small" type="info">
                {label}
              </ElTag>
            ))}
          </div>

          {result.value.mode === 'hybrid' && result.value.total >= HYBRID_CANDIDATE_LIMIT ? (
            <div class="mb-3 text-[12px] leading-5 text-foreground-secondary">
              混合检索最多返回 {HYBRID_CANDIDATE_LIMIT} 条融合候选，已展示最相关结果；需要全量命中请切换关键词模式。
            </div>
          ) : null}

          {result.value.list.length ? (
            <div class="flex flex-col gap-3">{result.value.list.map((hit, index) => renderHit(hit, index))}</div>
          ) : (
            <EmptyState description="没有命中任何切块" hint="试试更短的关键词，或放宽密级 / 切块类型筛选" />
          )}

          {result.value.citations?.length ? (
            <div class="mt-4">
              <div class="mb-2 flex items-center gap-2">
                <span class={sectionTitleClass}>引用依据 ({result.value.citations.length})</span>
                <span class={sectionHintClass}>后端给出的核对片段，可能和命中结果重复</span>
              </div>
              <div class="flex flex-col gap-2">
                {result.value.citations.map((citation, index) => (
                  <div key={`${citation.chunkId}-${index}`} class="rounded-base border border-border-light px-3 py-2">
                    <div class="mb-1 flex flex-wrap items-center gap-2">
                      <span class="text-[12px] font-medium text-foreground-emphasis">{citation.documentTitle}</span>
                      <span class={mutedClass}>
                        v{citation.version} · {citation.chunkId}
                      </span>
                      <span class="flex-1" />
                      <Button size="small" link type="primary" onClick={() => openDocument(citation.documentId)}>
                        打开文档
                      </Button>
                    </div>
                    {citation.headingPath ? (
                      <div class="mb-1 text-[11px] text-foreground-secondary">{citation.headingPath}</div>
                    ) : null}
                    <p class="m-0 whitespace-pre-wrap wrap-break-word text-[12px] leading-5 text-foreground">
                      {citation.snippet}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </>
      );
    };

    return () => (
      <Page>
        <ListPanel
          title="知识检索"
          description="跨文档检索需求、指标与验收口径，命中结果给出出处与高亮片段"
          icon={LucideSearch}
        >
          {{
            badge: () =>
              searched.value && result.value ? (
                <span class={countChipClass}>
                  {totalLabel.value} <span class={countChipValueClass}>{result.value.total}</span> 条
                </span>
              ) : null,
            toolbar: () => (
              <ListFilters
                model={searchForm}
                fields={[
                  { key: 'query', placeholder: '输入自然语言问题或关键词', width: 320 },
                  {
                    key: 'moduleId',
                    type: 'select',
                    placeholder: '全部模块',
                    width: 150,
                    filterable: true,
                    options: moduleOptions.value,
                  },
                  { key: 'docType', type: 'select', placeholder: '全部类型', width: 130, options: DOC_TYPE_OPTIONS },
                  {
                    key: 'sensitivity',
                    type: 'select',
                    placeholder: '不限密级',
                    width: 180,
                    multiple: true,
                    collapseTags: true,
                    options: SEARCH_SENSITIVITY_OPTIONS,
                  },
                  {
                    key: 'chunkTypes',
                    type: 'select',
                    placeholder: '不限切块',
                    width: 200,
                    multiple: true,
                    collapseTags: true,
                    options: CHUNK_TYPE_OPTIONS,
                  },
                ]}
                loading={loading.value}
                onSearch={onSearch}
                onReset={onReset}
                v-slots={{
                  extra: () => (
                    <div class="flex items-center gap-2">
                      <span class="text-[12px] text-foreground-secondary">检索模式</span>
                      <ElRadioGroup
                        modelValue={searchForm.mode}
                        size="small"
                        onUpdate:modelValue={(value: string | number | boolean) => {
                          searchForm.mode = value as KnowledgeSearchMode;
                        }}
                      >
                        <ElRadioButton value="hybrid" disabled={hybridUnavailable.value}>
                          混合
                        </ElRadioButton>
                        <ElRadioButton value="keyword">关键词</ElRadioButton>
                      </ElRadioGroup>
                      {hybridUnavailable.value ? (
                        <span class="text-[11px] text-warning">未配置向量化，混合会退回关键词</span>
                      ) : null}
                    </div>
                  ),
                }}
              />
            ),
            default: () => (
              <div class="flex min-h-0 flex-1 flex-col">
                <div class="min-h-0 flex-1 overflow-auto px-5 py-4">{renderContent()}</div>
                {result.value?.list.length ? (
                  <div class={listFooterClass}>
                    <Pagination
                      modelValue={pagination}
                      pageSizes={[10, 20, 50]}
                      layout="total, sizes, prev, pager, next, jumper"
                      onChange={(page: number, pageSize: number) => {
                        pagination.page = page;
                        pagination.pageSize = pageSize;
                        load();
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ),
          }}
        </ListPanel>

        <DocumentDetailDialog
          v-model={detailVisible.value}
          documentId={detailDocumentId.value}
          modules={modules.value}
        />
      </Page>
    );
  },
});
