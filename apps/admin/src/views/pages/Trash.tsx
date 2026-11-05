import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import Back from '~icons/lucide/arrow-left';
import Trash2 from '~icons/lucide/trash-2';
import RefreshLeft from '~icons/lucide/rotate-ccw';
import type { PageMeta } from '@free-code/types';
import { getPageListApi, restorePageApi, hardDeletePageApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import { DateTimeText, ListPage, StatusTag, useListQuery } from '@/components/list';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };

const columns: ITableColumn[] = [
  { field: 'name', title: '页面名称', minWidth: 180, align: 'left' },
  { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
  { field: 'version', title: '版本', width: 80 },
  // 后端 PageMetaVO 只有一个 deleted: 0/1 标志位，没有删除时间，所以这里给最后更新时间
  { field: 'updatedAt', title: '最后更新', width: 140, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 180, fixed: 'right', slots: { default: 'action' } },
];

export default defineComponent({
  name: 'PageTrash',
  setup() {
    const router = useRouter();

    const trashList = useListQuery<PageMeta, { keyword: string }>({
      fetcher: ({ keyword, page, pageSize }) => getPageListApi({ keyword, deleted: true, page, pageSize }),
      initialQuery: () => ({ keyword: '' }),
    });

    const handleRestore = async (row: PageMeta) => {
      try {
        await restorePageApi(row.id);
        ElMessage.success('已恢复');
        trashList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleHardDelete = async (row: PageMeta) => {
      try {
        await ElMessageBox.confirm(`彻底删除「${row.name}」后不可恢复，确定继续吗？`, '彻底删除', {
          type: 'error',
          confirmButtonText: '彻底删除',
        });
      } catch {
        return;
      }
      try {
        await hardDeletePageApi(row.id);
        ElMessage.success('已彻底删除');
        trashList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    return () => (
      <ListPage
        title="回收站"
        description="已删除页面可恢复；彻底删除后不可恢复"
        icon={Trash2}
        count={trashList.pagination.total}
        countLabel="个已删除页面"
        loading={trashList.loading.value}
        query={trashList.query}
        filters={[{ key: 'keyword', placeholder: '搜索页面名称' }]}
        search={trashList.search}
        reset={trashList.reset}
        columns={columns}
        data={trashList.list.value}
        pagination={trashList.pagination}
        onPageChange={trashList.changePage}
        cellSlots={{
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="success" onClick={() => handleRestore(row)}>
                <RefreshLeft />
                恢复
              </Button>
              <Button size="small" link type="danger" onClick={() => handleHardDelete(row)}>
                <Trash2 />
                彻底删除
              </Button>
            </span>
          ),
        }}
      >
        {{
          actions: () => (
            <Button onClick={() => router.push('/admin/pages')}>
              <Back />
              返回页面管理
            </Button>
          ),
        }}
      </ListPage>
    );
  },
});
