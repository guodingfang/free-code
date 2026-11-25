import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import Gauge from '~icons/lucide/gauge';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { ModuleItem } from '@free-code/types';
import { Button, TabPanelPage } from '@free-code/ui';
import {
  DateTimeText,
  ListFilters,
  ListPanel,
  ListTable,
  MutedText,
  PlainText,
  RowActions,
  RowTitle,
  StatusTag,
  TagList,
  countChipClass,
  countChipValueClass,
  useListQuery,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { hasAuth } from '@/router/utils/auth';
import { confirmAndRemove } from '@/utils/confirm';
import {
  deleteMetricApi,
  getMetricListApi,
  type KnowledgeCalcMode,
  type KnowledgeGranularity,
  type KnowledgeStatus,
  type LinkItem,
  type MetricItem,
} from '@/api';
import {
  CALC_MODE_LABEL,
  CALC_MODE_OPTIONS,
  GRANULARITY_LABEL,
  STATUS_LABEL,
  STATUS_OPTIONS,
  STATUS_TAG,
  metricColumns,
} from '../../constants';
import MetricDetailDialog from './MetricDetailDialog';
import MetricFormDialog from './MetricFormDialog';

export default defineComponent({
  name: 'MetricListTab',
  props: {
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  setup(props) {
    const canManage = hasAuth('knowledge:metric:manage');
    const router = useRouter();
    const metricList = useListQuery<
      MetricItem,
      { keyword: string; moduleId: string; status: KnowledgeStatus | ''; calcMode: KnowledgeCalcMode | '' }
    >({
      fetcher: (params) =>
        getMetricListApi({
          ...params,
          status: params.status || undefined,
          calcMode: params.calcMode || undefined,
        }),
      initialQuery: () => ({ keyword: '', moduleId: '', status: '', calcMode: '' }),
      pageSize: 20,
    });

    const formVisible = ref(false);
    const formMetric = ref<MetricItem | null>(null);
    const detailVisible = ref(false);
    const detailMetricId = ref('');
    const detailRefreshKey = ref(0);

    const moduleName = (id?: string | null) =>
      id ? props.modules.find((module) => module.id === id)?.name || id : '全局';

    const openCreate = () => {
      formMetric.value = null;
      formVisible.value = true;
    };

    const openEdit = (row: MetricItem) => {
      formMetric.value = row;
      formVisible.value = true;
    };

    const openDetail = (row: MetricItem) => {
      detailMetricId.value = row.id;
      detailVisible.value = true;
    };

    const handleDelete = (row: MetricItem) =>
      confirmAndRemove({
        message: `确定删除指标「${row.name}」吗？关联记录会保留但标记失效。`,
        remove: () => deleteMetricApi(row.id),
        onSuccess: metricList.load,
      });

    /** 文档详情在文档管理页，带 query 跳过去由那边自动开详情弹框 */
    const openLinkedDocument = (link: LinkItem) => {
      detailVisible.value = false;
      router.push({ path: '/admin/knowledge/documents', query: { documentId: link.targetId } });
    };

    return () => (
      <TabPanelPage>
        {{
          default: () => (
            <>
              <ListPanel title="指标" description="统一指标定义与口径，供文档、页面索引与检索结果引用" icon={Gauge}>
                {{
                  badge: () => (
                    <span class={countChipClass}>
                      共 <span class={countChipValueClass}>{metricList.pagination.total}</span> 个指标
                    </span>
                  ),
                  actions: () =>
                    canManage ? (
                      <Button type="primary" onClick={openCreate}>
                        <Plus />
                        新建指标
                      </Button>
                    ) : null,
                  toolbar: () => (
                    <ListFilters
                      model={metricList.query}
                      loading={metricList.loading.value}
                      onSearch={metricList.search}
                      onReset={metricList.reset}
                      fields={[
                        { key: 'keyword', placeholder: '搜索编码 / 名称', width: 224 },
                        {
                          key: 'moduleId',
                          type: 'select',
                          placeholder: '全部模块',
                          width: 144,
                          filterable: true,
                          options: props.modules.map((module) => ({ label: module.name, value: module.id })),
                        },
                        {
                          key: 'status',
                          type: 'select',
                          placeholder: '全部状态',
                          width: 128,
                          options: STATUS_OPTIONS,
                        },
                        {
                          key: 'calcMode',
                          type: 'select',
                          placeholder: '全部计算方式',
                          width: 144,
                          options: CALC_MODE_OPTIONS,
                        },
                      ]}
                    />
                  ),
                  default: () => (
                    <ListTable
                      columns={metricColumns}
                      data={metricList.list.value}
                      loading={metricList.loading.value}
                      pagination={metricList.pagination}
                      pageSizes={[20, 50, 100]}
                      onPageChange={metricList.changePage}
                      onRowClick={openDetail}
                      cellSlots={{
                        name: ({ row }: any) => (
                          <RowTitle
                            icon={Gauge}
                            title={row.name}
                            subtitle={row.code}
                            onTitleClick={() => openDetail(row)}
                          />
                        ),
                        moduleId: ({ row }: any) => <PlainText value={moduleName(row.moduleId)} />,
                        calcMode: ({ row }: any) => <PlainText value={CALC_MODE_LABEL[row.calcMode] || row.calcMode} />,
                        granularity: ({ row }: any) =>
                          row.granularity ? (
                            <PlainText value={GRANULARITY_LABEL[row.granularity as KnowledgeGranularity]} />
                          ) : (
                            <MutedText />
                          ),
                        dimensions: ({ row }: any) => <TagList values={row.dimensions ?? []} type="info" max={3} />,
                        status: ({ row }: any) => (
                          <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />
                        ),
                        updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
                        action: ({ row }: any) => (
                          <RowActions
                            actions={[
                              { key: 'detail', label: '详情', onClick: () => openDetail(row) },
                              {
                                key: 'edit',
                                label: '编辑',
                                icon: Pencil,
                                auth: 'knowledge:metric:manage',
                                onClick: () => openEdit(row),
                              },
                              {
                                key: 'remove',
                                label: '删除',
                                icon: Trash2,
                                type: 'danger',
                                auth: 'knowledge:metric:manage',
                                onClick: () => handleDelete(row),
                              },
                            ]}
                          />
                        ),
                        empty: () => <EmptyState description="暂无指标" hint="点击「新建指标」登记指标定义与口径" />,
                      }}
                    />
                  ),
                }}
              </ListPanel>

              <MetricFormDialog
                v-model={formVisible.value}
                metric={formMetric.value}
                modules={props.modules}
                onSaved={() => {
                  metricList.load();
                  detailRefreshKey.value += 1;
                }}
                onChanged={() => {
                  // 绑定变更发生在表单保存之前：只让详情重新取数，不刷新列表
                  detailRefreshKey.value += 1;
                }}
              />
              <MetricDetailDialog
                v-model={detailVisible.value}
                metricId={detailMetricId.value}
                refreshKey={detailRefreshKey.value}
                modules={props.modules}
                onChanged={metricList.load}
                onEdit={(metric: MetricItem) => openEdit(metric)}
                onOpenDocument={openLinkedDocument}
              />
            </>
          ),
        }}
      </TabPanelPage>
    );
  },
});
