import { defineComponent, ref } from 'vue';
import { ElMessage, ElTag, ElTooltip } from 'element-plus';
import Blocks from '~icons/lucide/blocks';
import Box from '~icons/lucide/box';
import RefreshCw from '~icons/lucide/refresh-cw';
import { getKnowledgeComponentListApi, syncComponentsApi, type ComponentCapabilityItem } from '@/api';
import { Button } from '@free-code/ui';
import EmptyState from '@/components/EmptyState';
import {
  ClampText,
  DateTimeText,
  ListPage,
  MutedText,
  RowActions,
  RowTitle,
  countChipClass,
  countChipValueClass,
  mutedClass,
  useListQuery,
  versionChipClass,
} from '@/components/list';
import { hasAuth } from '@/router/utils/auth';
import {
  COMPONENT_SOURCE_LABEL,
  SCHEMA_SOURCE_EMPTY_HINT,
  SCHEMA_SOURCE_HINT,
  SCHEMA_SOURCE_LABEL,
  SCHEMA_SOURCE_TAG,
  componentColumns,
} from '../constants';
import ComponentDetailDialog from './detail';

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

/** 1200 = 未同步到任何组件（free-page 不可达 / 组件未发布），文案要指到排查方向 */
function syncErrorCode(error: unknown): unknown {
  return (error as { response?: { data?: { code?: unknown } } } | undefined)?.response?.data?.code;
}

export default defineComponent({
  name: 'KnowledgeComponents',
  setup() {
    const canSync = hasAuth('knowledge:ops:manage');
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
          `同步完成：拉取 ${result.fetched}，新增 ${result.created}，更新 ${result.updated}，跳过 ${result.skipped}，含契约 ${result.withContract}`,
        );
        componentList.search();
      } catch (error) {
        if (syncErrorCode(error) === 1200) {
          ElMessage.warning('未同步到任何组件，请确认 free-page 已启动且组件已发布');
        }
      } finally {
        syncing.value = false;
      }
    };

    return () => (
      <ListPage
        title="组件能力"
        description="free-page 组件注册表的物化副本：发布组件后需要手动同步才会更新；列表不含契约明细，打开详情时按需拉取"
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
        onRowClick={openDetail}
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
            const source = row.schemaSource as string | null;
            return (
              <div class="flex flex-wrap items-center gap-1">
                {row.schemaVersion ? (
                  <span class={versionChipClass}>v{row.schemaVersion}</span>
                ) : (
                  <MutedText value="无契约版本" />
                )}
                <ElTooltip content={source ? SCHEMA_SOURCE_HINT[source] : SCHEMA_SOURCE_EMPTY_HINT} placement="top">
                  <ElTag size="small" type={source ? SCHEMA_SOURCE_TAG[source] || 'info' : 'info'}>
                    {source ? SCHEMA_SOURCE_LABEL[source] || source : '无契约'}
                  </ElTag>
                </ElTooltip>
              </div>
            );
          },
          syncedAt: ({ row }: any) => <DateTimeText value={row.syncedAt} />,
          action: ({ row }: any) => (
            <RowActions actions={[{ key: 'detail', label: '详情', onClick: () => openDetail(row) }]} />
          ),
          empty: () => (
            <EmptyState
              description="组件能力目录为空"
              hint="这里是 free-page 组件注册表的物化副本，需要主动同步才会出现数据。"
            >
              {{
                action: () =>
                  canSync ? (
                    <Button loading={syncing.value} onClick={handleSync}>
                      同步组件能力
                    </Button>
                  ) : (
                    <span class={mutedClass}>同步需要 knowledge:ops:manage 权限</span>
                  ),
              }}
            </EmptyState>
          ),
        }}
      >
        {{
          badge: () => (
            <>
              <ElTag size="small" type="info">
                内部
              </ElTag>
              <span class={countChipClass}>
                共 <span class={countChipValueClass}>{componentList.pagination.total}</span> 个组件
              </span>
            </>
          ),
          actions: () => (
            <>
              <Button loading={componentList.loading.value} onClick={componentList.load}>
                <RefreshCw />
                刷新
              </Button>
              {canSync ? (
                <Button type="primary" loading={syncing.value} onClick={handleSync}>
                  同步组件能力
                </Button>
              ) : null}
            </>
          ),
          default: () => <ComponentDetailDialog v-model={detailVisible.value} componentType={detailType.value} />,
        }}
      </ListPage>
    );
  },
});
