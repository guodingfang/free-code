import { computed, defineComponent, h, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElEmpty, ElMessage, ElOption, ElPagination, ElSelect, ElTag, ElTooltip } from 'element-plus';
import History from '~icons/lucide/history';
import Info from '~icons/lucide/info';
import Layers from '~icons/lucide/layers';
import LinkIcon from '~icons/lucide/link';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import Trash2 from '~icons/lucide/trash-2';
import UploadIcon from '~icons/lucide/upload';
import type { ModuleItem } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Dialog, copyText } from '@free-code/ui';
import DetailGridPanel from '@/components/DetailGridPanel';
import { DateTimeText } from '@/components/list';
import {
  deleteDocumentApi,
  deleteLinkApi,
  getDocumentChunksApi,
  getDocumentDetailApi,
  getDocumentVersionsApi,
  getLinksApi,
  rebuildEmbeddingApi,
  reindexDocumentApi,
  type DocumentChunk,
  type DocumentDetail,
  type DocumentVersion,
  type LinkItem,
} from '@/api';
import {
  codeChipClass,
  sectionNavClass,
  sectionNavCountActiveClass,
  sectionNavCountClass,
  sectionNavCountIdleClass,
  sectionNavIconClass,
  sectionNavItemActiveClass,
  sectionNavItemClass,
  sectionNavItemIdleClass,
} from '@/style/detail-layout';
import { cn } from '@/utils/cn';
import { confirmAction, confirmAndRemove, confirmDanger } from '@/utils/confirm';
import {
  CHUNK_TYPE_LABEL,
  CHUNK_TYPE_TAG,
  DOC_TYPE_LABEL,
  DOC_TYPE_TAG,
  EMBEDDING_CHUNK_STATUS_LABEL,
  EMBEDDING_CHUNK_STATUS_TAG,
  INGEST_STATUS_LABEL,
  INGEST_STATUS_TAG,
  LINK_TYPE_LABEL,
  SENSITIVITY_LABEL,
  SENSITIVITY_TAG,
  SOURCE_TYPE_LABEL,
  SOURCE_TYPE_TAG,
  STATUS_LABEL,
  STATUS_TAG,
} from '../../constants';
import { monoTextClass, mutedClass, sectionTitleClass, tagListClass } from '../../styles';
import DocumentFormDialog, { type DocumentFormMode } from './DocumentFormDialog';
import DocumentLinkDialog from './DocumentLinkDialog';
import DocumentUploadDialog from './DocumentUploadDialog';
import StaleTag from '../../components/StaleTag';

type SectionKey = 'overview' | 'versions' | 'chunks' | 'links';

/** 详情左侧分区：标签、图标与说明（数量在组件里按已加载数据补上） */
const SECTION_META: Array<{ key: SectionKey; label: string; icon: any; description: string }> = [
  { key: 'overview', label: '概览', icon: Info, description: '文档元数据、当前版本与切块概况。' },
  {
    key: 'versions',
    label: '版本',
    icon: History,
    description: '每次内容更新生成新版本，历史版本保留，可单独查看各版本的切块。',
  },
  {
    key: 'chunks',
    label: '切块',
    icon: Layers,
    description: '按标题切分、用于检索的片段；可切换版本查看，长文本按需展开。',
  },
  {
    key: 'links',
    label: '关联',
    icon: LinkIcon,
    description: '文档与页面、指标的关联记录；目标缺失时标记失效。',
  },
];

function targetTypeLabel(type: string): string {
  return { document: '文档', page: '页面', metric: '指标', dataSource: '数据源' }[type] || type;
}

const versionColumns: ITableColumn[] = [
  { field: 'version', title: '版本', width: 90, slots: { default: 'version' } },
  { field: 'ingestStatus', title: '切块状态', width: 100, slots: { default: 'ingestStatus' } },
  { field: 'charCount', title: '字符数', width: 80, align: 'right' },
  { field: 'headingCount', title: '标题数', width: 70, align: 'right' },
  { field: 'chunkCount', title: '切块数', width: 70, align: 'right' },
  { field: 'operator', title: '操作人', minWidth: 90, align: 'left', slots: { default: 'operator' } },
  { field: 'createdAt', title: '创建时间', width: 160, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 90, fixed: 'right', slots: { default: 'action' } },
];

const linkColumns: ITableColumn[] = [
  { field: 'targetName', title: '目标', minWidth: 180, align: 'left', slots: { default: 'targetName' } },
  { field: 'linkType', title: '关联类型', width: 90, slots: { default: 'linkType' } },
  { field: 'stale', title: '状态', width: 90, slots: { default: 'stale' } },
  { field: 'evidenceChunkId', title: '证据切块', width: 150, slots: { default: 'evidenceChunkId' } },
  { field: 'createdAt', title: '创建时间', width: 160, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 80, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'DocumentDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    documentId: { type: String, default: '' },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'changed'],
  setup(props, { emit }) {
    const loading = ref(false);
    const detail = ref<DocumentDetail | null>(null);
    const activeSection = ref<SectionKey>('overview');
    const links = ref<LinkItem[]>([]);
    const linksLoading = ref(false);
    const linkChunks = ref<DocumentChunk[]>([]);
    /** 切块正文默认折叠，长文本按需展开 */
    const expandedChunkIds = ref<Set<string>>(new Set());
    const embeddingRebuilding = ref(false);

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
      pageSize: 10,
      loading: false,
      version: undefined as number | undefined,
    });

    const formVisible = ref(false);
    const formMode = ref<DocumentFormMode>('create');
    const uploadVisible = ref(false);
    const linkVisible = ref(false);
    const linkKind = ref<'page' | 'metric'>('page');

    const title = computed(() => detail.value?.title || '文档详情');
    const moduleName = (id: string | null | undefined) =>
      id ? props.modules.find((module) => module.id === id)?.name || id : '全局';
    /** 来源详情：upload=文件名，confluence=空间/pageId；manual 与 api 没有额外信息 */
    const sourceDetail = computed(() => {
      const item = detail.value;
      if (!item) return '';
      if (item.sourceType === 'upload') return item.sourceRef || '';
      if (item.sourceType === 'confluence') return [item.sourceSpace, item.sourceRef].filter(Boolean).join(' / ');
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
                : undefined,
      })),
    );

    const loadLinks = async () => {
      if (!props.documentId) return;
      linksLoading.value = true;
      try {
        links.value = await getLinksApi({ sourceType: 'document', sourceId: props.documentId });
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        linksLoading.value = false;
      }
    };

    const loadVersions = async () => {
      if (!props.documentId) return;
      versionState.loading = true;
      try {
        const { list, total } = await getDocumentVersionsApi({
          documentId: props.documentId,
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
      if (!props.documentId) return;
      chunkState.loading = true;
      try {
        const { list, total } = await getDocumentChunksApi({
          documentId: props.documentId,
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

    const loadDetail = async () => {
      if (!props.documentId) return;
      loading.value = true;
      try {
        detail.value = await getDocumentDetailApi(props.documentId);
        versionState.page = 1;
        chunkState.page = 1;
        chunkState.version = detail.value?.currentVersion?.version;
        await Promise.all([loadVersions(), loadChunks(), loadLinks()]);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.modelValue, props.documentId] as const,
      ([visible]) => {
        if (!visible || !props.documentId) return;
        activeSection.value = 'overview';
        detail.value = null;
        links.value = [];
        expandedChunkIds.value = new Set();
        loadDetail();
      },
    );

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
            documentId: props.documentId,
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
      emit('changed');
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

    const handleReindex = async () => {
      if (!detail.value) return;
      const confirmed = await confirmAction('重建会删除该版本现有切块并按原文重新切块，版本号不变。继续？', {
        title: '重建索引',
        confirmText: '重建',
      });
      if (!confirmed) return;
      try {
        const result = await reindexDocumentApi(detail.value.id, detail.value.currentVersion?.version);
        ElMessage.success(`重建完成：${result.chunkCount} 个切块`);
        loadDetail();
        emit('changed');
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
        const result = await rebuildEmbeddingApi({ documentId: detail.value.id, version, force: true });
        if (result.failed > 0) ElMessage.warning(`向量重建完成，但 ${result.failed} 个切块失败`);
        else ElMessage.success(`向量重建完成：${result.embedded} 个切块`);
        loadChunks();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        embeddingRebuilding.value = false;
      }
    };

    const handleDelete = () => {
      const current = detail.value;
      if (!current) return;
      return confirmAndRemove({
        message: `确定删除文档「${current.title}」吗？关联记录会保留但标记失效。`,
        remove: () => deleteDocumentApi(current.id),
        onSuccess: () => {
          emit('changed');
          emit('update:modelValue', false);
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
        emit('changed');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    /** 分区级操作统一放在右面板头部，页脚只留全局操作 */
    const renderSectionActions = () => {
      if (!detail.value) return null;
      switch (activeSection.value) {
        case 'overview':
          return (
            <Button onClick={() => openForm('edit')}>
              <Pencil />
              编辑元数据
            </Button>
          );
        case 'versions':
          return (
            <>
              <Button onClick={() => (uploadVisible.value = true)}>
                <UploadIcon />
                上传新版本
              </Button>
              <Button type="primary" onClick={() => openForm('append')}>
                <Plus />
                追加版本
              </Button>
            </>
          );
        case 'chunks':
          return (
            <>
              <ElSelect
                v-model={chunkState.version}
                class="w-28!"
                placeholder="版本"
                onChange={() => {
                  chunkState.page = 1;
                  loadChunks();
                }}
              >
                {(detail.value.versions || []).map((version) => (
                  <ElOption key={version.version} label={`v${version.version}`} value={version.version} />
                ))}
              </ElSelect>
              <Button onClick={handleReindex}>
                <RefreshCw />
                重建索引
              </Button>
              <Button loading={embeddingRebuilding.value} onClick={handleRebuildEmbedding}>
                <Sparkles />
                重建向量
              </Button>
            </>
          );
        case 'links':
          return (
            <>
              <Button onClick={() => openLink('page')}>
                <Plus />
                关联页面
              </Button>
              <Button onClick={() => openLink('metric')}>
                <Plus />
                关联指标
              </Button>
            </>
          );
        default:
          return null;
      }
    };

    /** 只读信息项：标签与值同一行，列内左对齐成一条线，比「标签在上」矮一半也好扫读 */
    const renderInfoItem = (label: string, value: any, options: { mono?: boolean } = {}) => (
      <div class="flex min-w-0 items-baseline gap-2">
        <span class="w-14 shrink-0 text-[12px] leading-5 text-foreground-secondary">{label}</span>
        <div
          class={cn(
            'min-w-0 flex-1 text-[13px] leading-5 text-foreground-emphasis',
            options.mono ? 'truncate font-mono text-[12px]' : '',
          )}
          title={options.mono && typeof value === 'string' ? value : undefined}
        >
          {value}
        </div>
      </div>
    );

    const renderStatTile = (label: string, value: any) => (
      <div class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3.5 py-3">
        <span class="text-[11px] leading-4 text-foreground-secondary">{label}</span>
        <span class="text-[18px] font-semibold leading-6 text-foreground-emphasis tabular-nums">{value}</span>
      </div>
    );

    const renderOverview = () => {
      const current = detail.value!.currentVersion;
      return (
        <div class="flex flex-col gap-5">
          <section class="flex flex-col gap-3">
            <span class={sectionTitleClass}>文档信息</span>
            <div class="grid grid-cols-3 gap-x-8 gap-y-3">
              {renderInfoItem('编码', detail.value!.code, { mono: true })}
              {renderInfoItem(
                '类型',
                <ElTag size="small" type={DOC_TYPE_TAG[detail.value!.docType] || 'info'}>
                  {DOC_TYPE_LABEL[detail.value!.docType] || detail.value!.docType}
                </ElTag>,
              )}
              {renderInfoItem(
                '状态',
                <ElTag size="small" type={STATUS_TAG[detail.value!.status] || 'info'}>
                  {STATUS_LABEL[detail.value!.status] || detail.value!.status}
                </ElTag>,
              )}
              {renderInfoItem(
                '密级',
                <ElTag size="small" type={SENSITIVITY_TAG[detail.value!.sensitivity] || 'info'}>
                  {SENSITIVITY_LABEL[detail.value!.sensitivity] || detail.value!.sensitivity}
                </ElTag>,
              )}
              {renderInfoItem('归属模块', moduleName(detail.value!.moduleId))}
              {renderInfoItem(
                '来源',
                <span class="inline-flex min-w-0 items-center gap-1.5">
                  <ElTag size="small" type={SOURCE_TYPE_TAG[detail.value!.sourceType] || 'info'}>
                    {SOURCE_TYPE_LABEL[detail.value!.sourceType] || detail.value!.sourceType || '—'}
                  </ElTag>
                  {sourceDetail.value ? (
                    <span class="min-w-0 truncate" title={sourceDetail.value}>
                      {sourceDetail.value}
                    </span>
                  ) : null}
                </span>,
              )}
              {detail.value!.sourceVersion
                ? renderInfoItem('来源版本', detail.value!.sourceVersion, { mono: true })
                : null}
              {renderInfoItem('负责人', detail.value!.ownerName || '—')}
              {renderInfoItem('创建时间', detail.value!.createdAt)}
              {renderInfoItem('更新时间', detail.value!.updatedAt)}
              {renderInfoItem(
                '标签',
                detail.value!.tags?.length ? (
                  <div class={tagListClass}>
                    {detail.value!.tags.map((tag) => (
                      <ElTag key={tag} size="small" type="info">
                        {tag}
                      </ElTag>
                    ))}
                  </div>
                ) : (
                  '—'
                ),
              )}
            </div>
          </section>

          <div class="border-t border-border-light" />

          <section class="flex flex-col gap-3">
            <div class="flex items-center gap-2">
              <span class={sectionTitleClass}>当前版本</span>
              <span class={codeChipClass}>v{current?.version}</span>
            </div>
            <div class="grid grid-cols-4 gap-2.5">
              {renderStatTile('字符数', current?.charCount?.toLocaleString() ?? '—')}
              {renderStatTile('切块数', current?.chunkCount ?? '—')}
              {renderStatTile('标题数', current?.headingCount ?? '—')}
              {renderStatTile(
                '切块状态',
                <ElTag size="small" type={INGEST_STATUS_TAG[current?.ingestStatus || ''] || 'info'}>
                  {INGEST_STATUS_LABEL[current?.ingestStatus || ''] || current?.ingestStatus}
                </ElTag>,
              )}
            </div>
            {current?.errorMessage ? (
              <div class="rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
                切块失败：{current.errorMessage}
              </div>
            ) : null}
          </section>
        </div>
      );
    };

    const renderVersions = () => (
      <div class="flex flex-col gap-3">
        <DetailGridPanel
          columns={versionColumns}
          data={versionState.list}
          loading={versionState.loading}
          height={360}
          padded={false}
          hint="暂无版本"
        >
          {{
            version: ({ row }: { row: DocumentVersion }) => (
              <span class="inline-flex items-center gap-1.5">
                <span class="font-medium">v{row.version}</span>
                {row.version === detail.value?.currentVersion?.version ? (
                  <ElTag size="small" type="primary">
                    当前
                  </ElTag>
                ) : null}
              </span>
            ),
            ingestStatus: ({ row }: { row: DocumentVersion }) => {
              const tag = (
                <ElTag size="small" type={INGEST_STATUS_TAG[row.ingestStatus] || 'info'}>
                  {INGEST_STATUS_LABEL[row.ingestStatus] || row.ingestStatus}
                </ElTag>
              );
              return row.ingestStatus === 'failed' && row.errorMessage ? (
                <ElTooltip content={row.errorMessage} placement="top">
                  <span class="cursor-help">{tag}</span>
                </ElTooltip>
              ) : (
                tag
              );
            },
            operator: ({ row }: { row: DocumentVersion }) => row.operator || row.operatorId || '—',
            createdAt: ({ row }: { row: DocumentVersion }) => <DateTimeText value={row.createdAt} />,
            action: ({ row }: { row: DocumentVersion }) => (
              <Button link type="primary" onClick={() => showChunksOf(row.version)}>
                查看切块
              </Button>
            ),
          }}
        </DetailGridPanel>
        <div class="flex justify-end">
          <ElPagination
            v-model:currentPage={versionState.page}
            v-model:pageSize={versionState.pageSize}
            total={versionState.total}
            layout="total, prev, pager, next"
            onCurrent-change={() => loadVersions()}
          />
        </div>
      </div>
    );

    const renderChunks = () => (
      <div class="flex flex-col gap-3">
        <div v-loading={chunkState.loading} class="flex flex-col gap-2">
          {chunkState.list.map((chunk) => {
            const expanded = expandedChunkIds.value.has(chunk.id);
            const longText = chunk.textLen > 280 || chunk.text.length > 280;
            return (
              <div key={chunk.id} class="flex flex-col gap-2.5 rounded-base border border-border-light p-3.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-sm bg-background-subtle px-1.5 py-0.5 font-mono text-[11px] leading-4 text-foreground-secondary">
                    #{chunk.chunkNo}
                  </span>
                  <ElTag size="small" type={CHUNK_TYPE_TAG[chunk.chunkType] || 'info'}>
                    {CHUNK_TYPE_LABEL[chunk.chunkType] || chunk.chunkType}
                  </ElTag>
                  {chunk.embeddingStatus && chunk.embeddingStatus !== 'done' ? (
                    <ElTag size="small" type={EMBEDDING_CHUNK_STATUS_TAG[chunk.embeddingStatus] || 'info'}>
                      {EMBEDDING_CHUNK_STATUS_LABEL[chunk.embeddingStatus] || chunk.embeddingStatus}
                    </ElTag>
                  ) : null}
                  <span class={monoTextClass}>{chunk.headingPath || '—'}</span>
                  <span class={mutedClass}>{chunk.textLen} 字符</span>
                  {chunk.truncated ? (
                    <ElTag size="small" type="warning">
                      已截断
                    </ElTag>
                  ) : null}
                  {chunk.metricCodes?.map((code) => (
                    <ElTag key={code} size="small" type="info">
                      {code}
                    </ElTag>
                  ))}
                  <span class="flex-1" />
                  <Button link type="primary" onClick={() => copyChunk(chunk)}>
                    复制
                  </Button>
                  {longText ? (
                    <Button link onClick={() => toggleChunk(chunk.id)}>
                      {expanded ? '收起' : '展开'}
                    </Button>
                  ) : null}
                </div>
                <pre
                  class={[
                    'm-0 rounded-base bg-background-subtle/40 px-3 py-2.5 whitespace-pre-wrap wrap-break-word font-mono text-xs leading-[1.6] text-foreground',
                    expanded || !longText ? '' : 'max-h-40 overflow-hidden',
                  ]}
                >
                  {chunk.text}
                </pre>
                {!expanded && longText ? (
                  <div class="text-[11px] leading-4 text-foreground-secondary">正文已折叠，点击「展开」查看全文</div>
                ) : null}
              </div>
            );
          })}
          {!chunkState.list.length && !chunkState.loading ? <ElEmpty description="暂无切块" /> : null}
        </div>
        <div class="flex justify-end">
          <ElPagination
            v-model:currentPage={chunkState.page}
            v-model:pageSize={chunkState.pageSize}
            total={chunkState.total}
            layout="total, prev, pager, next"
            onCurrent-change={() => loadChunks()}
          />
        </div>
      </div>
    );

    const renderLinks = () => (
      <DetailGridPanel
        columns={linkColumns}
        data={links.value}
        loading={linksLoading.value}
        height={320}
        padded={false}
        hint="暂无关联记录"
      >
        {{
          targetName: ({ row }: { row: LinkItem }) => (
            <div class="flex flex-col gap-0.5">
              <span>{row.targetName || row.targetId}</span>
              <span class={mutedClass}>
                {targetTypeLabel(row.targetType)} · {row.targetId}
              </span>
            </div>
          ),
          linkType: ({ row }: { row: LinkItem }) => LINK_TYPE_LABEL[row.linkType] || row.linkType,
          stale: ({ row }: { row: LinkItem }) => <StaleTag stale={row.stale} staleReason={row.staleReason} />,
          evidenceChunkId: ({ row }: { row: LinkItem }) => (
            <span class={monoTextClass}>{row.evidenceChunkId || '—'}</span>
          ),
          createdAt: ({ row }: { row: LinkItem }) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: { row: LinkItem }) => (
            <Button link type="danger" onClick={() => handleDeleteLink(row)}>
              解除
            </Button>
          ),
        }}
      </DetailGridPanel>
    );

    const renderBody = () => {
      switch (activeSection.value) {
        case 'overview':
          return renderOverview();
        case 'versions':
          return renderVersions();
        case 'chunks':
          return renderChunks();
        case 'links':
          return renderLinks();
        default:
          return null;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="1040px"
        contentPadding="0"
        scrollable={false}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          header: () => (
            <div class="flex min-w-0 flex-col gap-2 pr-10">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">{title.value}</span>
                {detail.value ? (
                  <>
                    <ElTag size="small" type={STATUS_TAG[detail.value.status] || 'info'}>
                      {STATUS_LABEL[detail.value.status] || detail.value.status}
                    </ElTag>
                    <ElTag
                      size="small"
                      type={INGEST_STATUS_TAG[detail.value.currentVersion?.ingestStatus || ''] || 'info'}
                    >
                      {INGEST_STATUS_LABEL[detail.value.currentVersion?.ingestStatus || ''] ||
                        detail.value.currentVersion?.ingestStatus}
                    </ElTag>
                  </>
                ) : null}
              </div>
              {detail.value ? (
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-foreground-secondary">
                  <span class={codeChipClass}>{detail.value.code}</span>
                  <span>模块：{moduleName(detail.value.moduleId)}</span>
                  <span>当前 v{detail.value.currentVersion?.version}</span>
                  <span>切块 {detail.value.currentVersion?.chunkCount ?? 0}</span>
                </div>
              ) : null}
            </div>
          ),
          default: () => (
            <>
              <div class="flex min-h-0 overflow-hidden" style={{ height: 'min(580px, calc(85dvh - 220px))' }}>
                <nav
                  class={cn(
                    'w-44 shrink-0 overflow-auto border-r border-border-light bg-background-subtle/40 p-3',
                    sectionNavClass,
                  )}
                >
                  <div class="flex flex-col gap-0.5">
                    {sections.value.map((section) => (
                      <button
                        type="button"
                        key={section.key}
                        class={cn(
                          sectionNavItemClass,
                          activeSection.value === section.key ? sectionNavItemActiveClass : sectionNavItemIdleClass,
                        )}
                        onClick={() => {
                          activeSection.value = section.key;
                        }}
                      >
                        <span class={sectionNavIconClass}>{h(section.icon)}</span>
                        <span>{section.label}</span>
                        {section.count !== undefined ? (
                          <span
                            class={cn(
                              sectionNavCountClass,
                              activeSection.value === section.key
                                ? sectionNavCountActiveClass
                                : sectionNavCountIdleClass,
                            )}
                          >
                            {section.count}
                          </span>
                        ) : null}
                      </button>
                    ))}
                  </div>
                  <div class="mt-auto border-t border-border-light pt-2">
                    <Button
                      link
                      type="danger"
                      class="w-full! justify-start! px-2.5!"
                      disabled={!detail.value}
                      onClick={handleDelete}
                    >
                      <Trash2 />
                      删除文档
                    </Button>
                  </div>
                </nav>

                <div class="flex min-w-0 flex-1 flex-col">
                  <div class="flex shrink-0 items-center justify-between gap-4 border-b border-border-light px-6 py-3.5">
                    <div class="min-w-0">
                      <div class="text-[14px] font-semibold leading-5 text-foreground-emphasis">
                        {sections.value.find((section) => section.key === activeSection.value)?.label}
                      </div>
                      <div class="mt-0.5 text-[12px] leading-4.5 text-foreground-secondary">
                        {sections.value.find((section) => section.key === activeSection.value)?.description}
                      </div>
                    </div>
                    <div class="flex shrink-0 items-center gap-2">{renderSectionActions()}</div>
                  </div>

                  <div v-loading={loading.value} class="min-h-0 flex-1 overflow-auto px-6 py-5">
                    {detail.value ? (
                      renderBody()
                    ) : !loading.value ? (
                      <div class="flex h-full items-center justify-center">
                        <ElEmpty description="文档不存在或已删除" />
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <DocumentFormDialog
                v-model={formVisible.value}
                mode={formMode.value}
                document={detail.value}
                currentVersion={detail.value?.currentVersion?.version ?? 0}
                modules={props.modules}
                tagOptions={props.tagOptions}
                onSaved={handleSaved}
              />
              <DocumentUploadDialog
                v-model={uploadVisible.value}
                mode="append"
                document={detail.value}
                modules={props.modules}
                tagOptions={props.tagOptions}
                onSaved={handleSaved}
              />
              <DocumentLinkDialog
                v-model={linkVisible.value}
                documentId={props.documentId}
                kind={linkKind.value}
                chunks={linkChunks.value}
                onSaved={handleSaved}
              />
            </>
          ),
        }}
      </Dialog>
    );
  },
});
