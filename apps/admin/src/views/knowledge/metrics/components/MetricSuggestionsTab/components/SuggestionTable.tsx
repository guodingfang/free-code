import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import Ban from '~icons/lucide/ban';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import {
  DateTimeText,
  ListTable,
  MutedText,
  RowActions,
  StatusTag,
  cellClampClass,
  cellNumberClass,
  cellNumberUnitClass,
  cellPrimaryClass,
  cellSecondaryClass,
  meterFillClass,
  meterRowClass,
  meterTrackClass,
  meterValueClass,
  type ListPagination,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import type { MetricSuggestionVO } from '@/api';
import {
  METRIC_SUGGESTION_STATUS_LABEL,
  METRIC_SUGGESTION_STATUS_TAG,
  metricConfidenceLevel,
} from '../../../../constants';
import { descriptionTextClass } from '../../../../styles';

export default defineComponent({
  name: 'MetricSuggestionTable',
  props: {
    columns: { type: Array as PropType<ITableColumn[]>, default: () => [] },
    data: { type: Array as PropType<MetricSuggestionVO[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    pagination: { type: Object as PropType<ListPagination>, required: true },
  },
  emits: ['selectionChange', 'pageChange', 'rowClick', 'create', 'ignore', 'remove', 'editMetric', 'openDocument'],
  setup(props, { emit, expose }) {
    const tableRef = ref<any>();
    expose({ clearSelection: () => tableRef.value?.clearSelection?.() });
    return () => (
      <ListTable
        ref={tableRef}
        columns={props.columns}
        data={props.data}
        loading={props.loading}
        pagination={props.pagination}
        pageSizes={[20, 50, 100]}
        selectable
        onSelectionChange={(rows: MetricSuggestionVO[]) => emit('selectionChange', rows)}
        onPageChange={(page: number, pageSize: number) => emit('pageChange', page, pageSize)}
        onRowClick={(row: MetricSuggestionVO) => emit('rowClick', row)}
        cellSlots={{
          name: ({ row }: any) => (
            <span class="flex min-w-0 flex-col gap-0.5">
              <span class="flex min-w-0 items-center gap-1.5">
                <span class={cellPrimaryClass} title={row.name}>
                  {row.name}
                </span>
                {row.unitHint ? (
                  <ElTag size="small" type="info">
                    {row.unitHint}
                  </ElTag>
                ) : null}
              </span>
              {row.chunkId ? <span class={cellSecondaryClass}>切块 {row.chunkId}</span> : null}
            </span>
          ),
          documentTitle: ({ row }: any) => (
            <span
              class={[descriptionTextClass, 'cursor-pointer transition-colors hover:text-primary']}
              title={row.documentTitle || row.documentId}
              onClick={(event: MouseEvent) => {
                event.stopPropagation();
                emit('openDocument', row);
              }}
            >
              {row.documentTitle || row.documentId}
            </span>
          ),
          evidence: ({ row }: any) => (
            <span
              class={[cellClampClass, row.definitionSnippet ? 'cursor-pointer hover:text-primary' : '']}
              title={row.definitionSnippet ?? ''}
            >
              {row.definitionSnippet || '—'}
            </span>
          ),
          confidence: ({ row }: any) => {
            const level = metricConfidenceLevel(row.confidence);
            if (!level) return <MutedText />;
            const value = Math.min(1, Math.max(0, row.confidence));
            return (
              <span class={meterRowClass} title={`置信度 ${value.toFixed(2)}`}>
                <span class={meterTrackClass}>
                  <span class={[meterFillClass, level.fillClass]} style={{ width: `${Math.round(value * 100)}%` }} />
                </span>
                <span class={meterValueClass}>
                  {level.label} {value.toFixed(2)}
                </span>
              </span>
            );
          },
          frequency: ({ row }: any) =>
            row.frequency == null ? (
              <MutedText />
            ) : (
              <span class={cellNumberClass}>
                {row.frequency}
                <span class={cellNumberUnitClass}>次</span>
              </span>
            ),
          status: ({ row }: any) => (
            <StatusTag
              value={row.status}
              labels={METRIC_SUGGESTION_STATUS_LABEL}
              types={METRIC_SUGGESTION_STATUS_TAG}
            />
          ),
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt ?? ''} />,
          action: ({ row }: any) => {
            if (row.status === 'pending') {
              return (
                <RowActions
                  actions={[
                    {
                      key: 'create',
                      label: '创建指标',
                      icon: Plus,
                      auth: 'knowledge:metric:manage',
                      onClick: () => emit('create', row),
                    },
                    {
                      key: 'ignore',
                      label: '忽略',
                      icon: Ban,
                      type: 'danger',
                      auth: 'knowledge:metric:manage',
                      onClick: () => emit('ignore', row),
                    },
                    {
                      key: 'delete',
                      label: '移除',
                      icon: Trash2,
                      type: 'danger',
                      auth: 'knowledge:metric:manage',
                      onClick: () => emit('remove', row),
                    },
                  ]}
                />
              );
            }
            if (row.status === 'created') {
              return (
                <RowActions
                  actions={[
                    {
                      key: 'edit',
                      label: '去补口径',
                      icon: Pencil,
                      auth: 'knowledge:metric:manage',
                      onClick: () => emit('editMetric', row.metricId),
                    },
                  ]}
                />
              );
            }
            return (
              <RowActions
                actions={[
                  {
                    key: 'delete',
                    label: '移除',
                    icon: Trash2,
                    type: 'danger',
                    auth: 'knowledge:metric:manage',
                    onClick: () => emit('remove', row),
                  },
                ]}
              />
            );
          },
          empty: () => <EmptyState description="暂无待建指标" hint="上传需求文档后，系统会自动识别可能的指标" />,
        }}
      />
    );
  },
});
