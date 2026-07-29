import { defineComponent } from 'vue';
import { ElTable, ElTableColumn, ElButton, ElTag, ElSpace, ElInput, ElPagination } from 'element-plus';
import { Plus, Search, Edit, Delete, View } from '@element-plus/icons-vue';
import { css } from '@emotion/css';

export default defineComponent({
  setup() {
    const tableData = [
      { id: '1', name: '首页', status: 'published', updatedAt: '2026-07-28 10:00', author: 'admin' },
      { id: '2', name: '关于我们', status: 'draft', updatedAt: '2026-07-27 15:30', author: 'admin' },
      { id: '3', name: '产品中心', status: 'published', updatedAt: '2026-07-26 09:00', author: 'admin' },
    ];

    const statusMap: Record<string, string> = {
      published: 'success',
      draft: 'info',
      archived: 'warning',
    };
    const statusLabel: Record<string, string> = {
      published: '已发布',
      draft: '草稿',
      archived: '已下线',
    };

    return () => (
      <div class={css({ padding: '20px' })}>
        <div class={css({ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' })}>
          <ElSpace>
            <ElInput placeholder="搜索页面名称" v-slots={{ prefix: () => <Search /> }} style={{ width: '240px' }} />
            <ElButton type="primary">
              <Plus />
              新建页面
            </ElButton>
          </ElSpace>
        </div>
        <ElTable data={tableData} border>
          <ElTableColumn prop="name" label="页面名称" />
          <ElTableColumn prop="status" label="状态" v-slots={{
            default: ({ row }: any) => <ElTag type={(statusMap[row.status] || 'info') as any}>{statusLabel[row.status]}</ElTag>,
          }} />
          <ElTableColumn prop="updatedAt" label="更新时间" />
          <ElTableColumn prop="author" label="作者" />
          <ElTableColumn label="操作" v-slots={{
            default: () => (
              <ElSpace>
                <ElButton size="small" type="primary" link><Edit /> 编辑</ElButton>
                <ElButton size="small" type="primary" link><View /> 预览</ElButton>
                <ElButton size="small" type="danger" link><Delete /> 删除</ElButton>
              </ElSpace>
            ),
          }} />
        </ElTable>
        <div class={css({ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' })}>
          <ElPagination layout="prev, pager, next" total={100} />
        </div>
      </div>
    );
  },
});
