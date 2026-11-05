import { defineComponent } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import Download from '~icons/lucide/download';
import LayoutTemplate from '~icons/lucide/layout-template';
import Trash2 from '~icons/lucide/trash-2';
import type { TemplateItem } from '@free-code/types';
import { getTemplateListApi, deleteTemplateApi, createPageFromTemplateApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { ClampText, DateTimeText, ListPage, MutedText, RowTitle, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { openEditor } from '@/utils/open';

const columns: ITableColumn[] = [
  { field: 'name', title: '模板名称', minWidth: 200, align: 'left', slots: { default: 'name' } },
  { field: 'description', title: '描述', minWidth: 220, align: 'left', slots: { default: 'description' } },
  { field: 'author', title: '作者', width: 120, slots: { default: 'author' } },
  { field: 'createdAt', title: '创建时间', width: 160, slots: { default: 'createdAt' } },
  { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'TemplateManage',
  setup() {
    const templateList = useListQuery<TemplateItem, { keyword: string }>({
      fetcher: (params) => getTemplateListApi(params),
      initialQuery: () => ({ keyword: '' }),
    });

    const handleCreatePage = async (row: TemplateItem) => {
      try {
        const createdPage = await createPageFromTemplateApi(row.id, row.name);
        ElMessage.success(`已基于模板创建「${createdPage.name}」`);
        openEditor(createdPage.id);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleDelete = async (row: TemplateItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模板「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteTemplateApi(row.id);
        ElMessage.success('已删除');
        templateList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    return () => (
      <ListPage
        title="页面模板"
        description="在页面管理中对「已发布」页面执行「存模板」，即可在此复用"
        icon={LayoutTemplate}
        count={templateList.pagination.total}
        countLabel="个模板"
        loading={templateList.loading.value}
        query={templateList.query}
        filters={[{ key: 'keyword', placeholder: '搜索模板名称' }]}
        search={templateList.search}
        reset={templateList.reset}
        columns={columns}
        data={templateList.list.value}
        pagination={templateList.pagination}
        onPageChange={templateList.changePage}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={LayoutTemplate} title={row.name} subtitle={`模板 #${row.id}`} />,
          description: ({ row }: any) => <ClampText value={row.description} />,
          author: ({ row }: any) =>
            row.author ? <span class="text-[12px] text-foreground">{row.author}</span> : <MutedText />,
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => handleCreatePage(row)}>
                <Download />
                用模板建页面
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                <Trash2 />
                删除
              </Button>
            </span>
          ),
          empty: () => (
            <EmptyState description="暂无页面模板" hint="在页面管理中对「已发布」页面存模板后，这里会出现" />
          ),
        }}
      />
    );
  },
});
