import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag } from 'element-plus';
import FileStack from '~icons/lucide/file-stack';
import FileText from '~icons/lucide/file-text';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Rocket from '~icons/lucide/rocket';
import Settings2 from '~icons/lucide/settings-2';
import Trash2 from '~icons/lucide/trash-2';
import { PAGE_ENV_LABELS } from '@free-code/types';
import { Button } from '@free-code/ui';
import { ListPage, DateTimeText, MutedText, RowActions, RowTitle, StatusTag } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { hasAuth } from '@/router/utils/auth';
import { openEditor } from '@/utils/open';
import NewPageDialog from './components/NewPageDialog';
import PublishDialog from './components/PublishDialog';
import { usePageList } from './composables/usePageList';
import { PAGE_ENV_TAG, STATUS_LABEL, STATUS_OPTIONS, STATUS_TAG, pageColumns } from './constants';

export default defineComponent({
  name: 'PageManage',
  setup() {
    const router = useRouter();
    const pageList = usePageList();

    return () => (
      <ListPage
        title="页面管理"
        description="页面工作副本与发布版本维护，版本号即工作副本版本"
        icon={FileStack}
        count={pageList.pagination.total}
        countLabel="个页面"
        loading={pageList.loading.value}
        query={pageList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索页面名称' },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: STATUS_OPTIONS },
        ]}
        search={pageList.search}
        reset={pageList.reset}
        columns={pageColumns}
        data={pageList.list.value}
        pagination={pageList.pagination}
        onPageChange={pageList.changePage}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={FileText} title={row.name} subtitle={String(row.id)} />,
          description: ({ row }: any) =>
            row.description ? (
              <span class="block truncate text-left text-[12px] text-foreground-secondary" title={row.description}>
                {row.description}
              </span>
            ) : (
              <MutedText />
            ),
          moduleName: ({ row }: any) =>
            row.moduleName ? (
              <ElTag size="small" type="primary">
                {row.moduleName}
              </ElTag>
            ) : (
              <MutedText />
            ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          version: ({ row }: any) => (
            <span class="tabular-nums text-[12px] text-foreground-secondary">v{row.version}</span>
          ),
          publishInfo: ({ row }: any) => {
            const pointers = row.envs ?? [];
            if (!pointers.length) return <MutedText value="未发布" />;
            return (
              <span class="flex items-center gap-1 whitespace-nowrap">
                {pointers.map((pointer: any) => (
                  <ElTag key={pointer.env} size="small" type={PAGE_ENV_TAG[pointer.env] as any}>
                    {PAGE_ENV_LABELS[pointer.env]} v{pointer.version}
                  </ElTag>
                ))}
              </span>
            );
          },
          action: ({ row }: any) => (
            <RowActions
              actions={[
                {
                  key: 'edit',
                  label: '编辑',
                  icon: Pencil,
                  auth: 'page:update',
                  onClick: () => openEditor(row.id),
                },
                { key: 'config', label: '配置', icon: Settings2, onClick: () => pageList.openDetail(row) },
                {
                  key: 'publish',
                  label: '发布',
                  icon: Rocket,
                  type: 'success',
                  auth: 'page:publish',
                  onClick: () => pageList.openPublish(row),
                },
                {
                  key: 'remove',
                  label: '删除',
                  icon: Trash2,
                  type: 'danger',
                  auth: 'page:delete',
                  onClick: () => pageList.remove(row),
                },
              ]}
            />
          ),
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          empty: () => (
            <EmptyState
              description="暂无页面"
              hint={hasAuth('page:create') ? '调整搜索条件，或点击「新建页面」开始创建' : '调整搜索条件后再试'}
            />
          ),
        }}
      >
        {{
          actions: () => (
            <>
              {hasAuth('page:create') ? (
                <Button type="primary" onClick={() => (pageList.newDialogVisible.value = true)}>
                  <Plus />
                  新建页面
                </Button>
              ) : null}
              {/* 回收站里只有恢复 / 彻底删除，都归 page:delete；没有删除权限进去也动不了 */}
              {hasAuth('page:delete') ? (
                <Button onClick={() => router.push('/admin/pages/trash')}>
                  <Trash2 />
                  回收站
                </Button>
              ) : null}
            </>
          ),
          default: () => (
            <>
              <NewPageDialog
                v-model={pageList.newDialogVisible.value}
                modules={pageList.modules.value}
                onCreated={(id: string) => {
                  openEditor(id);
                  pageList.load();
                }}
              />
              <PublishDialog
                modelValue={pageList.publishDialogVisible.value}
                version={pageList.publishTarget.value?.version ?? null}
                envPointers={pageList.publishPointers.value}
                loading={pageList.publishing.value}
                onUpdate:modelValue={(value: boolean) => {
                  pageList.publishDialogVisible.value = value;
                }}
                onConfirm={pageList.publish}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
