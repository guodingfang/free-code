import { defineComponent, ref } from 'vue';
import { ElMessage, ElTag } from 'element-plus';
import Blocks from '~icons/lucide/blocks';
import Box from '~icons/lucide/box';
import RefreshCw from '~icons/lucide/refresh-cw';
import { getKnowledgeComponentListApi, syncComponentsApi, type ComponentCapabilityItem } from '@/api';
import { Button } from '@free-code/ui';
import {
  ClampText,
  DateTimeText,
  ListPage,
  MutedText,
  RowTitle,
  cellActionClass,
  mutedClass,
  meterFillClass,
  meterRowClass,
  meterTrackClass,
  meterValueClass,
  useListQuery,
  versionChipClass,
} from '@/components/list';
import { COMPONENT_SOURCE_LABEL, SCHEMA_SOURCE_LABEL, componentColumns } from '../constants';
import ComponentDetailDialog from './components/ComponentDetailDialog';

const SOURCE_OPTIONS = Object.entries(COMPONENT_SOURCE_LABEL).map(([value, label]) => ({ value, label }));

/** 行首图标按来源着色，与「分组 / 来源」列的色点同一套语义色 */
const SOURCE_CHIP: Record<string, string> = {
  system: 'bg-primary/10 text-primary',
  business: 'bg-success/10 text-success',
  composite: 'bg-warning/10 text-warning',
};

const SOURCE_DOT: Record<string, string> = {
  system: 'bg-primary',
  business: 'bg-success',
  composite: 'bg-warning',
};

/** 置信度刻度条按档着色：高置信一眼看出可信，低置信提醒需要复核 */
function confidenceFillClass(confidence: number): string {
  if (confidence >= 0.8) return 'bg-success';
  if (confidence >= 0.5) return 'bg-primary';
  return 'bg-warning';
}

export default defineComponent({
  name: 'KnowledgeComponents',
  setup() {
    const syncing = ref(false);
    const detailVisible = ref(false);
    const detailType = ref('');

    const componentList = useListQuery<ComponentCapabilityItem, { keyword: string; groupName: string; source: string }>(
      {
        fetcher: (params) => getKnowledgeComponentListApi(params),
        initialQuery: () => ({ keyword: '', groupName: '', source: '' }),
        pageSize: 20,
      },
    );

    const openDetail = (row: ComponentCapabilityItem) => {
      detailType.value = row.type;
      detailVisible.value = true;
    };

    const handleSync = async () => {
      syncing.value = true;
      try {
        const result = await syncComponentsApi();
        ElMessage.success(
          `同步完成：拉取 ${result.fetched}，新增 ${result.created}，更新 ${result.updated}，跳过 ${result.skipped}`,
        );
        componentList.search();
      } catch {
        /* free-page 不可达等业务错误已由提示拦截器展示 */
      } finally {
        syncing.value = false;
      }
    };

    return () => (
      <ListPage
        title="组件能力"
        description="组件契约清单，列表不含明细，打开详情时按需拉取"
        icon={Blocks}
        count={componentList.pagination.total}
        countLabel="个组件"
        loading={componentList.loading.value}
        query={componentList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索组件类型 / 名称' },
          { key: 'groupName', placeholder: '分组名', width: 160 },
          { key: 'source', type: 'select', placeholder: '全部来源', width: 144, options: SOURCE_OPTIONS },
        ]}
        search={componentList.search}
        reset={componentList.reset}
        columns={componentColumns}
        data={componentList.list.value}
        pagination={componentList.pagination}
        pageSizes={[20, 50, 100]}
        onPageChange={componentList.changePage}
        rowClassName={() => 'cursor-pointer'}
        gridEvents={{ onCellClick: ({ row }: { row: ComponentCapabilityItem }) => openDetail(row) }}
        cellSlots={{
          type: ({ row }: any) => (
            <RowTitle
              iconClass={SOURCE_CHIP[row.source] || ''}
              title={row.name || row.type}
              subtitle={row.name && row.name !== row.type ? row.type : ''}
            >
              {{ icon: () => <Box class="size-3.5" /> }}
            </RowTitle>
          ),
          groupName: ({ row }: any) => (
            <span class="flex flex-col items-start gap-1">
              <span
                class={[
                  'max-w-full truncate text-[12px] leading-4',
                  row.groupName ? 'font-medium text-foreground-emphasis' : mutedClass,
                ]}
                title={row.groupName || '未分组'}
              >
                {row.groupName || '未分组'}
              </span>
              {row.source ? (
                <span class="flex items-center gap-1.5 text-[11px] leading-4 text-foreground-secondary">
                  <span
                    class={['size-1.5 shrink-0 rounded-full', SOURCE_DOT[row.source] || 'bg-foreground-secondary']}
                  />
                  {COMPONENT_SOURCE_LABEL[row.source] || row.source}
                </span>
              ) : null}
            </span>
          ),
          semanticDesc: ({ row }: any) => <ClampText value={row.semanticDesc} />,
          schemaVersion: ({ row }: any) => {
            const confidence = typeof row.confidence === 'number' ? Math.min(1, Math.max(0, row.confidence)) : null;
            return (
              <span class="flex flex-col items-start gap-1.5">
                <span class="flex flex-wrap items-center gap-1">
                  {row.schemaVersion ? (
                    <span class={versionChipClass}>v{row.schemaVersion}</span>
                  ) : (
                    <MutedText value="无契约版本" />
                  )}
                  {row.schemaSource ? (
                    <ElTag size="small" type={row.schemaSource === 'derived' ? 'warning' : 'success'}>
                      {SCHEMA_SOURCE_LABEL[row.schemaSource] || row.schemaSource}
                    </ElTag>
                  ) : null}
                </span>
                {confidence !== null ? (
                  <span class={meterRowClass} title={`置信度 ${confidence.toFixed(2)}`}>
                    <span class={meterTrackClass}>
                      <span
                        class={[meterFillClass, confidenceFillClass(confidence)]}
                        style={{ width: `${Math.round(confidence * 100)}%` }}
                      />
                    </span>
                    <span class={meterValueClass}>置信度 {confidence.toFixed(2)}</span>
                  </span>
                ) : null}
              </span>
            );
          },
          syncedAt: ({ row }: any) => <DateTimeText value={row.syncedAt} />,
          action: ({ row }: any) => (
            <span class={cellActionClass}>
              <Button
                size="small"
                link
                type="primary"
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  openDetail(row);
                }}
              >
                详情
              </Button>
            </span>
          ),
        }}
      >
        {{
          actions: () => (
            <>
              <Button loading={componentList.loading.value} onClick={componentList.load}>
                <RefreshCw />
                刷新
              </Button>
              <Button type="primary" loading={syncing.value} onClick={handleSync}>
                同步组件能力
              </Button>
            </>
          ),
          default: () => <ComponentDetailDialog v-model={detailVisible.value} componentType={detailType.value} />,
        }}
      </ListPage>
    );
  },
});
