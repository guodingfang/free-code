import { defineComponent, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, ElTag } from 'element-plus';
import { Icon } from '@iconify/vue';
import Boxes from '~icons/lucide/boxes';
import Plus from '~icons/lucide/plus';
import Settings2 from '~icons/lucide/settings-2';
import Trash2 from '~icons/lucide/trash-2';
import { ENV_KEYS, ENV_LABELS, ENV_SHORT_LABELS, readModuleEnv } from '@free-code/types';
import type { EnvKey, ModuleEnvConfig, ModuleItem, ModuleStatus } from '@free-code/types';
import { getModuleListApi, deleteModuleApi } from '@/api';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button } from '@free-code/ui';
import {
  ClampText,
  CountText,
  DateTimeText,
  ListPage,
  MutedText,
  RowTitle,
  StatusTag,
  useListQuery,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { cn } from '@/utils/cn';
import ModuleFormDialog from './components/ModuleFormDialog';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<ModuleStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

const STATUS_OPTIONS = [
  { label: '启用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
];

const columns: ITableColumn[] = [
  { field: 'name', title: '模块', minWidth: 200, align: 'left', slots: { default: 'name' } },
  { field: 'status', title: '状态', width: 76, slots: { default: 'status' } },
  { field: 'leader', title: '负责人', width: 110, slots: { default: 'leader' } },
  { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
  { field: 'envs', title: '环境', width: 96, align: 'center', slots: { default: 'envs' } },
  { field: 'styleSetIds', title: '样式集', width: 76, align: 'center', slots: { default: 'styleSetIds' } },
  { field: 'createdAt', title: '创建时间', width: 130, slots: { default: 'createdAt' } },
  { field: 'updatedAt', title: '更新时间', width: 130, slots: { default: 'updatedAt' } },
  { field: 'action', title: '操作', width: 140, fixed: 'right', slots: { default: 'action' } },
];

/** 环境只标出「有没有配过」，不在列表里摊开 apiPrefix / headers */
const hasEnvConfig = (env?: ModuleEnvConfig): boolean =>
  Boolean(env && (env.apiPrefix || env.baseUrl || env.timeout || (env.headers && Object.keys(env.headers).length)));

/** 模块图标：支持 "ep:box" 这类 iconify 名称，否则退回首字 */
function renderModuleIcon(row: any) {
  const iconName = String(row.icon || '')
    .trim()
    .replace('/', ':');
  if (/^[a-z0-9-]+:[a-z0-9-]+$/i.test(iconName)) return <Icon icon={iconName} />;
  return (
    <span>
      {String(row.name || '模')
        .trim()
        .slice(0, 1)}
    </span>
  );
}

export default defineComponent({
  name: 'ModuleManage',
  setup() {
    const router = useRouter();
    const dialogVisible = ref(false);

    const moduleList = useListQuery<ModuleItem, { keyword: string; status: ModuleStatus | '' }>({
      fetcher: (params) => getModuleListApi(params),
      initialQuery: () => ({ keyword: '', status: '' }),
    });

    const handleDelete = async (row: ModuleItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模块「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteModuleApi(row.id);
        ElMessage.success('已删除');
        moduleList.load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    return () => (
      <ListPage
        title="模块管理"
        description="模块承载页面归属、环境地址与统一拦截器配置"
        icon={Boxes}
        count={moduleList.pagination.total}
        countLabel="个模块"
        loading={moduleList.loading.value}
        query={moduleList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索模块编码/名称' },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: STATUS_OPTIONS },
        ]}
        search={moduleList.search}
        reset={moduleList.reset}
        columns={columns}
        data={moduleList.list.value}
        pagination={moduleList.pagination}
        onPageChange={moduleList.changePage}
        cellSlots={{
          name: ({ row }: any) => (
            <RowTitle title={row.name} subtitle={row.code}>
              {{ icon: () => renderModuleIcon(row) }}
            </RowTitle>
          ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          leader: ({ row }: any) =>
            row.leader ? <span class="text-[12px] text-foreground">{row.leader}</span> : <MutedText />,
          description: ({ row }: any) => <ClampText value={row.description} />,
          envs: ({ row }: any) => {
            const envs = (row.envs || {}) as Partial<Record<EnvKey, ModuleEnvConfig>>;
            return (
              <div class="flex items-center justify-center gap-1">
                {ENV_KEYS.map((envKey) => {
                  const configured = hasEnvConfig(readModuleEnv(envs, envKey));
                  return (
                    <span
                      key={envKey}
                      title={`${ENV_LABELS[envKey]}：${configured ? '已配置' : '未配置'}`}
                      class={cn(
                        'inline-flex size-5 items-center justify-center rounded text-[10px] leading-none',
                        configured
                          ? 'bg-primary/15 font-medium text-primary'
                          : 'bg-background-emphasis text-foreground-secondary',
                      )}
                    >
                      {ENV_SHORT_LABELS[envKey].slice(0, 1)}
                    </span>
                  );
                })}
              </div>
            );
          },
          styleSetIds: ({ row }: any) =>
            row.styleSetIds?.length ? <CountText value={row.styleSetIds.length} unit="个" /> : <MutedText />,
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <span class="inline-flex items-center gap-3">
              <Button size="small" link type="primary" onClick={() => router.push(`/admin/modules/${row.id}`)}>
                <Settings2 />
                配置
              </Button>
              <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                <Trash2 />
                删除
              </Button>
            </span>
          ),
          empty: () => <EmptyState description="暂无模块" hint="点击「新建模块」创建第一个模块" />,
        }}
      >
        {{
          actions: () => (
            <Button type="primary" onClick={() => (dialogVisible.value = true)}>
              <Plus />
              新建模块
            </Button>
          ),
          default: () => <ModuleFormDialog v-model={dialogVisible.value} onSaved={moduleList.load} />,
        }}
      </ListPage>
    );
  },
});
