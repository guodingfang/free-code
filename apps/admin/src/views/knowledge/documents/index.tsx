import { computed, defineComponent, ref } from 'vue';
import { ElMessage, ElMessageBox, ElTag, ElTooltip } from 'element-plus';
import FileText from '~icons/lucide/file-text';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import {
  deleteDocumentApi,
  getDocumentListApi,
  type DocumentItem,
  type KnowledgeDocType,
  type KnowledgeSensitivity,
  type KnowledgeStatus,
} from '@/api';
import { Button } from '@free-code/ui';
import { DateTimeText, ListPage, MutedText, PlainText, RowTitle, StatusTag, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
import {
  DOC_TYPE_LABEL,
  DOC_TYPE_OPTIONS,
  DOC_TYPE_TAG,
  INGEST_STATUS_LABEL,
  INGEST_STATUS_TAG,
  SENSITIVITY_LABEL,
  SENSITIVITY_OPTIONS,
  SENSITIVITY_TAG,
  STATUS_LABEL,
  STATUS_OPTIONS,
  STATUS_TAG,
  documentColumns,
} from '../constants';
import { tagListClass } from '../styles';
import DocumentDetailDialog from './components/DocumentDetailDialog';
import DocumentFormDialog from './components/DocumentFormDialog';

export default defineComponent({
  name: 'KnowledgeDocuments',
  setup() {
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

    const documentList = useListQuery<
      DocumentItem,
      {
        keyword: string;
        moduleId: string;
        docType: KnowledgeDocType | '';
        status: KnowledgeStatus | '';
        sensitivity: KnowledgeSensitivity | '';
        tag: string;
      }
    >({
      fetcher: (params) =>
        getDocumentListApi({
          ...params,
          docType: params.docType || undefined,
          status: params.status || undefined,
          sensitivity: params.sensitivity || undefined,
        }),
      initialQuery: () => ({ keyword: '', moduleId: '', docType: '', status: '', sensitivity: '', tag: '' }),
    });

    const formVisible = ref(false);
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

    const handleDelete = async (row: DocumentItem) => {
      try {
        await ElMessageBox.confirm(`确定删除文档「${row.title}」吗？关联记录会保留但标记失效。`, '删除确认', {
          type: 'warning',
        });
      } catch {
        return;
      }
      try {
        await deleteDocumentApi(row.id);
        ElMessage.success('已删除');
        documentList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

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
        rowClassName={() => 'cursor-pointer'}
        gridEvents={{ onCellClick: ({ row }: { row: DocumentItem }) => openDetail(row) }}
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
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => openDetail(row)}>
                详情
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                <Trash2 />
                删除
              </Button>
            </span>
          ),
          empty: () => <EmptyState description="暂无文档" hint="点击「新建文档」录入需求、设计或指标口径" />,
        }}
      >
        {{
          actions: () => (
            <Button type="primary" onClick={() => (formVisible.value = true)}>
              <Plus />
              新建文档
            </Button>
          ),
          default: () => (
            <>
              <DocumentFormDialog
                v-model={formVisible.value}
                mode="create"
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
