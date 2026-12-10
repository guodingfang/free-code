import { defineComponent, ref } from 'vue';
import FileStack from '~icons/lucide/file-stack';
import FileText from '~icons/lucide/file-text';
import RefreshCw from '~icons/lucide/refresh-cw';
import { getPageIndexListApi, type PageIndexItem } from '@/api';
import { Button } from '@free-code/ui';
import { formatPageVersion } from '@free-code/utils';
import {
  ClampText,
  CountText,
  DateTimeText,
  ListPage,
  MutedText,
  PlainText,
  RowActions,
  RowTitle,
  useListQuery,
} from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { hasAuth } from '@/router/utils/auth';
import { confirmDanger } from '@/utils/confirm';
import { submitKnowledgeTask } from '../submitTask';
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

    /** 入队同时要 knowledge:ops:manage（重建）与 knowledge:task:manage（提交任务） */
    const canRebuild = hasAuth('knowledge:ops:manage') && hasAuth('knowledge:task:manage');

    const rebuildingPageId = ref('');
    const detailVisible = ref(false);
    const detailPageId = ref('');

    const openDetail = (row: PageIndexItem) => {
      detailPageId.value = row.pageId;
      detailVisible.value = true;
    };

    const rebuild = async (pageId: string, force: boolean, moduleId?: string | null) => {
      if (force) {
        const confirmed = await confirmDanger(
          '强制重建会无视 schema 哈希直接覆盖索引，仅在确认页面已变化但索引没跟上时使用。',
          { title: '强制重建', confirmText: '重建' },
        );
        if (!confirmed) return;
      }
      rebuildingPageId.value = pageId;
      try {
        await submitKnowledgeTask(
          {
            taskType: 'page_index_rebuild',
            bizId: pageId,
            ...(moduleId ? { moduleId } : {}),
            payload: { force },
          },
          { successText: '已提交页面索引重建任务' },
        );
      } catch {
        /* 页面未发布 / free-page 不可达等业务错误已由提示拦截器展示 */
      } finally {
        if (rebuildingPageId.value === pageId) rebuildingPageId.value = '';
      }
    };

    const rebuildDetail = (force: boolean) => {
      const moduleId = pageIndexList.list.value.find((item) => item.pageId === detailPageId.value)?.moduleId;
      void rebuild(detailPageId.value, force, moduleId);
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
        onRowClick={openDetail}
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
                {formatPageVersion(row.publishedVersion)}
              </span>
            ),
          componentCount: ({ row }: any) => <CountText value={row.componentCount ?? 0} unit="个" />,
          summary: ({ row }: any) => <ClampText value={row.summary} />,
          lastIndexedAt: ({ row }: any) => <DateTimeText value={row.lastIndexedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'detail', label: '详情', onClick: () => openDetail(row) },
                ...(canRebuild
                  ? [
                      {
                        key: 'rebuild',
                        label: '重建',
                        type: 'default' as const,
                        loading: rebuildingPageId.value === row.pageId,
                        onClick: () => rebuild(row.pageId, false, row.moduleId),
                      },
                    ]
                  : []),
              ]}
            />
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
              canRebuild={canRebuild}
              onRebuild={rebuildDetail}
            />
          ),
        }}
      </ListPage>
    );
  },
});
