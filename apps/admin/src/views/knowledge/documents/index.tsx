import { computed, defineComponent, onActivated, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElTag, ElTooltip } from 'element-plus';
import FileText from '~icons/lucide/file-text';
import LinkIcon from '~icons/lucide/link-2';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import UploadIcon from '~icons/lucide/upload';
import BookMarked from '~icons/lucide/book-marked';
import {
  deleteDocumentApi,
  getDocumentListApi,
  type DocumentItem,
  type KnowledgeDocType,
  type KnowledgeSensitivity,
  type KnowledgeSourceType,
  type KnowledgeStatus,
} from '@/api';
import { Button } from '@free-code/ui';
import {
  DateTimeText,
  ListPage,
  MutedText,
  PlainText,
  RowActions,
  RowTitle,
  StatusTag,
  useListQuery,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { hasAuth } from '@/router/utils/auth';
import { confirmAndRemove } from '@/utils/confirm';
import {
  DOC_TYPE_LABEL,
  DOC_TYPE_OPTIONS,
  DOC_TYPE_TAG,
  INGEST_STATUS_LABEL,
  INGEST_STATUS_TAG,
  SENSITIVITY_LABEL,
  SENSITIVITY_OPTIONS,
  SENSITIVITY_TAG,
  SOURCE_TYPE_LABEL,
  SOURCE_TYPE_OPTIONS,
  SOURCE_TYPE_TAG,
  STATUS_LABEL,
  STATUS_OPTIONS,
  STATUS_TAG,
  documentColumns,
} from '../constants';
import {
  CONFLUENCE_UNAVAILABLE_HINT,
  confluenceUnavailable,
  confluenceUnavailableReason,
  loadConfluenceStatus,
} from '../confluenceAvailability';
import {
  loadYuqueStatus,
  YUQUE_UNAVAILABLE_HINT,
  yuqueStatus,
  yuqueUnavailable,
  yuqueUnavailableReason,
} from '../yuqueAvailability';
import { descriptionTextClass, tagListClass } from '../styles';
import ConfluenceDialog from './components/ConfluenceDialog';
import DocumentDetailDialog from './components/DocumentDetailDialog';
import DocumentFormDialog from './components/DocumentFormDialog';
import DocumentUploadDialog from './components/DocumentUploadDialog';
import YuqueDialog from './components/YuqueDialog';

export default defineComponent({
  name: 'KnowledgeDocuments',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

    const documentList = useListQuery<
      DocumentItem,
      {
        keyword: string;
        moduleId: string;
        docType: KnowledgeDocType | '';
        status: KnowledgeStatus | '';
        sensitivity: KnowledgeSensitivity | '';
        sourceType: KnowledgeSourceType | '';
        tag: string;
      }
    >({
      fetcher: (params) =>
        getDocumentListApi({
          ...params,
          docType: params.docType || undefined,
          status: params.status || undefined,
          sensitivity: params.sensitivity || undefined,
          sourceType: params.sourceType || undefined,
        }),
      // 后端「不传 status = 全部」保持不变；管理端默认只看生效文档，需要时再切到全部
      initialQuery: () => ({
        keyword: '',
        moduleId: '',
        docType: '',
        status: 'active',
        sensitivity: '',
        sourceType: '',
        tag: '',
      }),
    });

    onMounted(() => {
      // 两个外部来源各自探测、各自判断是否可用：任一方配置故障不应连带锁死另一方
      void loadConfluenceStatus();
      void loadYuqueStatus();
    });

    const formVisible = ref(false);
    const uploadVisible = ref(false);
    const confluenceVisible = ref(false);
    const yuqueVisible = ref(false);
    const detailVisible = ref(false);
    const detailDocumentId = ref('');

    const tagOptions = computed(() =>
      [...new Set(documentList.list.value.flatMap((document) => document.tags ?? []))].sort(),
    );

    const filterByTag = (tag: string) => {
      documentList.query.tag = tag;
      documentList.search();
    };

    const openDetail = (row: DocumentItem) => {
      detailDocumentId.value = row.id;
      detailVisible.value = true;
    };

    /** 待建指标等页面带 `?documentId=...` 跳进来时直接开详情；开完清掉 query，避免重复弹出 */
    const openDetailFromRoute = () => {
      const documentId = route.query.documentId;
      if (typeof documentId !== 'string' || !documentId) return;
      detailDocumentId.value = documentId;
      detailVisible.value = true;
      router.replace({ path: route.path, query: { ...route.query, documentId: undefined } });
    };
    onMounted(openDetailFromRoute);
    watch(() => route.query.documentId, openDetailFromRoute);
    onActivated(openDetailFromRoute);

    const handleDelete = (row: DocumentItem) =>
      confirmAndRemove({
        message: `确定删除文档「${row.title}」吗？关联记录会保留但标记失效。`,
        remove: () => deleteDocumentApi(row.id),
        onSuccess: documentList.load,
      });

    return () => (
      <ListPage
        title="文档管理"
        description="需求、设计与指标口径的原始文档，切块后供检索与生成引用"
        icon={FileText}
        count={documentList.pagination.total}
        countLabel="篇文档"
        loading={documentList.loading.value}
        query={documentList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索标题', width: 208 },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 144,
            filterable: true,
            options: moduleOptions.value,
          },
          { key: 'docType', type: 'select', placeholder: '全部类型', width: 120, options: DOC_TYPE_OPTIONS },
          {
            key: 'sourceType',
            type: 'select',
            placeholder: '全部来源',
            width: 128,
            options: SOURCE_TYPE_OPTIONS,
          },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 120, options: STATUS_OPTIONS },
          { key: 'sensitivity', type: 'select', placeholder: '全部密级', width: 120, options: SENSITIVITY_OPTIONS },
          {
            key: 'tag',
            type: 'select',
            placeholder: '全部标签',
            width: 128,
            filterable: true,
            options: tagOptions.value.map((tag) => ({ label: tag, value: tag })),
          },
        ]}
        search={documentList.search}
        reset={documentList.reset}
        columns={documentColumns}
        data={documentList.list.value}
        pagination={documentList.pagination}
        onPageChange={documentList.changePage}
        onRowClick={openDetail}
        cellSlots={{
          title: ({ row }: any) => (
            <RowTitle
              icon={FileText}
              title={row.title}
              subtitle={row.code || '—'}
              onTitleClick={() => openDetail(row)}
            />
          ),
          tags: ({ row }: any) => {
            const tags: string[] = row.tags ?? [];
            if (!tags.length) return <MutedText />;
            // 标签列保持窄，多出来的收进 +N 的悬停提示里，点具体标签直接按它筛选
            const visibleTags = tags.slice(0, 2);
            const restTags = tags.slice(2);
            return (
              <div class={tagListClass}>
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    class="inline-flex cursor-pointer"
                    title="按该标签筛选"
                    onClick={(event: MouseEvent) => {
                      event.stopPropagation();
                      filterByTag(tag);
                    }}
                  >
                    <ElTag size="small" type="info">
                      {tag}
                    </ElTag>
                  </span>
                ))}
                {restTags.length ? (
                  <ElTooltip content={restTags.join('、')} placement="top">
                    <ElTag size="small" type="info">
                      +{restTags.length}
                    </ElTag>
                  </ElTooltip>
                ) : null}
              </div>
            );
          },
          docType: ({ row }: any) => (
            <ElTag size="small" type={DOC_TYPE_TAG[row.docType] || 'info'}>
              {DOC_TYPE_LABEL[row.docType] || row.docType}
            </ElTag>
          ),
          sourceType: ({ row }: any) => {
            // 文件上传显示原文件名，Confluence 显示「空间 / pageId」，语雀显示知识库 namespace；
            // 三种外部来源都允许重名，不能当唯一键
            const detail =
              row.sourceType === 'upload'
                ? row.sourceRef
                : row.sourceType === 'confluence'
                  ? [row.sourceSpace, row.sourceRef].filter(Boolean).join(' / ')
                  : row.sourceType === 'yuque'
                    ? row.sourceSpace
                    : '';
            // 语雀没有「打开原文」链接（缺 source_slug），只能把 docId 与内容版本放在悬停里
            const hover =
              row.sourceType === 'yuque'
                ? [row.sourceRef ? `docId ${row.sourceRef}` : '', row.sourceVersion || ''].filter(Boolean).join(' · ')
                : detail;
            return (
              <div class="flex min-w-0 flex-col gap-0.5">
                <ElTag size="small" type={SOURCE_TYPE_TAG[row.sourceType] || 'info'} class="self-start!">
                  {SOURCE_TYPE_LABEL[row.sourceType] || row.sourceType || '—'}
                </ElTag>
                {detail ? (
                  <span class={descriptionTextClass} title={hover}>
                    {detail}
                  </span>
                ) : null}
              </div>
            );
          },
          moduleId: ({ row }: any) => <PlainText value={moduleName(row.moduleId, '全局')} />,
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          sensitivity: ({ row }: any) => (
            <ElTag size="small" type={SENSITIVITY_TAG[row.sensitivity] || 'info'}>
              {SENSITIVITY_LABEL[row.sensitivity] || row.sensitivity}
            </ElTag>
          ),
          ingestStatus: ({ row }: any) => {
            const tag = (
              <ElTag size="small" type={INGEST_STATUS_TAG[row.ingestStatus] || 'info'}>
                {INGEST_STATUS_LABEL[row.ingestStatus] || row.ingestStatus}
              </ElTag>
            );
            // 失败原因只在列表里给一个悬停入口，详情页仍保留完整错误
            return row.ingestStatus === 'failed' && row.errorMessage ? (
              <ElTooltip content={row.errorMessage} placement="top">
                <span class="cursor-help">{tag}</span>
              </ElTooltip>
            ) : (
              tag
            );
          },
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'detail', label: '详情', onClick: () => openDetail(row) },
                {
                  key: 'remove',
                  label: '删除',
                  icon: Trash2,
                  type: 'danger',
                  auth: 'knowledge:doc:delete',
                  onClick: () => handleDelete(row),
                },
              ]}
            />
          ),
          empty: () => (
            <EmptyState description="暂无文档" hint="点击「新建文档」或「上传文档」录入需求、设计或指标口径" />
          ),
        }}
      >
        {{
          actions: () =>
            hasAuth('knowledge:doc:upload') ? (
              <>
                <Button onClick={() => (uploadVisible.value = true)}>
                  <UploadIcon />
                  上传文档
                </Button>
                <ElTooltip
                  content={confluenceUnavailableReason.value || CONFLUENCE_UNAVAILABLE_HINT}
                  disabled={!confluenceUnavailable.value}
                >
                  <span>
                    <Button disabled={confluenceUnavailable.value} onClick={() => (confluenceVisible.value = true)}>
                      <LinkIcon />
                      Confluence 导入
                    </Button>
                  </span>
                </ElTooltip>
                <ElTooltip
                  content={yuqueUnavailableReason.value || YUQUE_UNAVAILABLE_HINT}
                  disabled={!yuqueUnavailable.value}
                >
                  <span>
                    <Button
                      disabled={yuqueUnavailable.value}
                      title={yuqueStatus.value?.namespace ? `当前库：${yuqueStatus.value.namespace}` : ''}
                      onClick={() => (yuqueVisible.value = true)}
                    >
                      <BookMarked />
                      语雀导入
                    </Button>
                  </span>
                </ElTooltip>
                <Button type="primary" onClick={() => (formVisible.value = true)}>
                  <Plus />
                  新建文档
                </Button>
              </>
            ) : null,
          default: () => (
            <>
              <DocumentFormDialog
                v-model={formVisible.value}
                mode="create"
                modules={modules.value}
                tagOptions={tagOptions.value}
                onSaved={documentList.load}
              />
              <DocumentUploadDialog
                v-model={uploadVisible.value}
                mode="create"
                modules={modules.value}
                tagOptions={tagOptions.value}
                onSaved={documentList.load}
              />
              <ConfluenceDialog
                v-model={confluenceVisible.value}
                modules={modules.value}
                tagOptions={tagOptions.value}
                onSaved={documentList.load}
              />
              <YuqueDialog
                v-model={yuqueVisible.value}
                modules={modules.value}
                tagOptions={tagOptions.value}
                onSaved={documentList.load}
              />
              <DocumentDetailDialog
                v-model={detailVisible.value}
                documentId={detailDocumentId.value}
                modules={modules.value}
                tagOptions={tagOptions.value}
                onChanged={documentList.load}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
