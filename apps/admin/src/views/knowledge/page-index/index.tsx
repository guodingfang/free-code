import { defineComponent, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import FileStack from '~icons/lucide/file-stack';
import FileText from '~icons/lucide/file-text';
import RefreshCw from '~icons/lucide/refresh-cw';
import { getPageIndexListApi, rebuildPageIndexApi, type PageIndexItem } from '@/api';
import { Button } from '@free-code/ui';
import {
  ClampText,
  CountText,
  DateTimeText,
  ListPage,
  MutedText,
  PlainText,
  RowTitle,
  useListQuery,
} from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { pageIndexColumns } from '../constants';
import PageIndexDetailDialog from './components/PageIndexDetailDialog';

export default defineComponent({
  name: 'KnowledgePageIndex',
  setup() {
    const { modules, options: moduleOptions, moduleName } = useModuleOptions();

    const pageIndexList = useListQuery<PageIndexItem, { keyword: string; moduleId: string }>({
      fetcher: (params) => getPageIndexListApi(params),
      initialQuery: () => ({ keyword: '', moduleId: '' }),
      pageSize: 20,
    });

    const rebuildingPageId = ref('');
    const detailVisible = ref(false);
    const detailPageId = ref('');
    const detailRefreshKey = ref(0);

    const openDetail = (row: PageIndexItem) => {
      detailPageId.value = row.pageId;
      detailVisible.value = true;
    };

    const rebuild = async (pageId: string, force: boolean) => {
      if (force) {
        try {
          await ElMessageBox.confirm(
            '强制重建会无视 schema 哈希直接覆盖索引，仅在确认页面已变化但索引没跟上时使用。',
            '强制重建',
            { type: 'warning' },
          );
        } catch {
          return;
        }
      }
      rebuildingPageId.value = pageId;
      try {
        const result = await rebuildPageIndexApi({ pageId, force });
        if (result.changed) {
          ElMessage.success(`已重建索引，组件数 ${result.componentCount ?? '—'}`);
        } else {
          ElMessage.info('页面 schema 未变化，索引保持原样');
        }
        if (detailVisible.value && detailPageId.value === pageId) {
          detailRefreshKey.value += 1;
        }
        pageIndexList.load();
      } catch {
        /* 页面未发布 / free-page 不可达等业务错误已由提示拦截器展示 */
      } finally {
        if (rebuildingPageId.value === pageId) rebuildingPageId.value = '';
      }
    };

    return () => (
      <ListPage
        title="页面索引"
        description="页面发布时自动抽取组件与引用资源，供检索与 AI 上下文使用"
        icon={FileStack}
        count={pageIndexList.pagination.total}
        countLabel="个页面"
        loading={pageIndexList.loading.value}
        query={pageIndexList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索页面名称 / 页面 ID' },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 176,
            filterable: true,
            options: moduleOptions.value,
          },
        ]}
        search={pageIndexList.search}
        reset={pageIndexList.reset}
        columns={pageIndexColumns}
        data={pageIndexList.list.value}
        pagination={pageIndexList.pagination}
        pageSizes={[20, 50, 100]}
        onPageChange={pageIndexList.changePage}
        rowClassName={() => 'cursor-pointer'}
        gridEvents={{ onCellClick: ({ row }: { row: PageIndexItem }) => openDetail(row) }}
        cellSlots={{
          pageName: ({ row }: any) => (
            <RowTitle
              icon={FileText}
              title={row.pageName || '未命名页面'}
              subtitle={row.pageId}
              onTitleClick={() => openDetail(row)}
            />
          ),
          moduleId: ({ row }: any) => <PlainText value={moduleName(row.moduleId, '全局')} />,
          publishedVersion: ({ row }: any) =>
            row.publishedVersion == null ? (
              <MutedText value="未发布" />
            ) : (
              <span class="text-[13px] font-semibold tabular-nums text-foreground-emphasis">
                v{row.publishedVersion}
              </span>
            ),
          componentCount: ({ row }: any) => <CountText value={row.componentCount ?? 0} unit="个" />,
          summary: ({ row }: any) => <ClampText value={row.summary} />,
          lastIndexedAt: ({ row }: any) => <DateTimeText value={row.lastIndexedAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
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
              <Button
                size="small"
                link
                loading={rebuildingPageId.value === row.pageId}
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  rebuild(row.pageId, false);
                }}
              >
                重建
              </Button>
            </span>
          ),
        }}
      >
        {{
          actions: () => (
            <Button loading={pageIndexList.loading.value} onClick={pageIndexList.load}>
              <RefreshCw />
              刷新
            </Button>
          ),
          default: () => (
            <PageIndexDetailDialog
              v-model={detailVisible.value}
              pageId={detailPageId.value}
              modules={modules.value}
              rebuilding={rebuildingPageId.value === detailPageId.value}
              refreshKey={detailRefreshKey.value}
              onRebuild={(force: boolean) => rebuild(detailPageId.value, force)}
            />
          ),
        }}
      </ListPage>
    );
  },
});
