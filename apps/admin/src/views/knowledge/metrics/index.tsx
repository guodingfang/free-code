import { defineComponent, ref } from 'vue';
import Gauge from '~icons/lucide/gauge';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import {
  deleteMetricApi,
  getMetricListApi,
  type KnowledgeCalcMode,
  type KnowledgeGranularity,
  type KnowledgeStatus,
  type MetricItem,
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
  TagList,
  useListQuery,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { confirmAndRemove } from '@/utils/confirm';
import {
  CALC_MODE_LABEL,
  CALC_MODE_OPTIONS,
  GRANULARITY_LABEL,
  STATUS_LABEL,
  STATUS_OPTIONS,
  STATUS_TAG,
  metricColumns,
} from '../constants';
import MetricDetailDialog from './components/MetricDetailDialog';
import MetricFormDialog from './components/MetricFormDialog';

export default defineComponent({
  name: 'KnowledgeMetrics',
  setup() {
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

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
    });

    const formVisible = ref(false);
    const formMetric = ref<MetricItem | null>(null);
    const detailVisible = ref(false);
    const detailMetricId = ref('');
    const detailRefreshKey = ref(0);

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

    return () => (
      <ListPage
        title="指标"
        description="统一指标定义与口径，供文档、页面索引与检索结果引用"
        icon={Gauge}
        count={metricList.pagination.total}
        countLabel="个指标"
        loading={metricList.loading.value}
        query={metricList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索编码 / 名称', width: 224 },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 144,
            filterable: true,
            options: moduleOptions.value,
          },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 128, options: STATUS_OPTIONS },
          { key: 'calcMode', type: 'select', placeholder: '全部计算方式', width: 144, options: CALC_MODE_OPTIONS },
        ]}
        search={metricList.search}
        reset={metricList.reset}
        columns={metricColumns}
        data={metricList.list.value}
        pagination={metricList.pagination}
        pageSizes={[20, 50, 100]}
        onPageChange={metricList.changePage}
        onRowClick={openDetail}
        cellSlots={{
          name: ({ row }: any) => (
            <RowTitle icon={Gauge} title={row.name} subtitle={row.code} onTitleClick={() => openDetail(row)} />
          ),
          moduleId: ({ row }: any) => <PlainText value={moduleName(row.moduleId, '全局')} />,
          calcMode: ({ row }: any) => <PlainText value={CALC_MODE_LABEL[row.calcMode] || row.calcMode} />,
          granularity: ({ row }: any) =>
            row.granularity ? (
              <PlainText value={GRANULARITY_LABEL[row.granularity as KnowledgeGranularity]} />
            ) : (
              <MutedText />
            ),
          dimensions: ({ row }: any) => <TagList values={row.dimensions ?? []} type="info" max={3} />,
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'detail', label: '详情', onClick: () => openDetail(row) },
                { key: 'edit', label: '编辑', icon: Pencil, onClick: () => openEdit(row) },
                { key: 'remove', label: '删除', icon: Trash2, type: 'danger', onClick: () => handleDelete(row) },
              ]}
            />
          ),
          empty: () => <EmptyState description="暂无指标" hint="点击「新建指标」登记指标定义与口径" />,
        }}
      >
        {{
          actions: () => (
            <Button type="primary" onClick={openCreate}>
              <Plus />
              新建指标
            </Button>
          ),
          default: () => (
            <>
              <MetricFormDialog
                v-model={formVisible.value}
                metric={formMetric.value}
                modules={modules.value}
                onSaved={() => {
                  metricList.load();
                  detailRefreshKey.value += 1;
                }}
              />
              <MetricDetailDialog
                v-model={detailVisible.value}
                metricId={detailMetricId.value}
                refreshKey={detailRefreshKey.value}
                modules={modules.value}
                onChanged={metricList.load}
                onEdit={(metric: MetricItem) => openEdit(metric)}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
