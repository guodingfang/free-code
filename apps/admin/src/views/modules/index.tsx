import { defineComponent, reactive, ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Icon } from '@iconify/vue';
import Plus from '~icons/lucide/plus';
import Settings2 from '~icons/lucide/settings-2';
import Trash2 from '~icons/lucide/trash-2';
import { ENV_KEYS, ENV_LABELS, ENV_SHORT_LABELS, readModuleEnv } from '@free-code/types';
import type { EnvKey, ModuleEnvConfig, ModuleItem, ModuleStatus } from '@free-code/types';
import { getModuleListApi, deleteModuleApi } from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Button, Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';
import { cn } from '@/utils/cn';
import ModuleFormDialog from './components/ModuleFormDialog';

const STATUS_LABEL: Record<string, string> = { enabled: '启用', disabled: '停用' };
const STATUS_TAG: Record<ModuleStatus, 'success' | 'info'> = { enabled: 'success', disabled: 'info' };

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
    const loading = ref(false);
    const list = ref<ModuleItem[]>([]);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', status: '' as ModuleStatus | '' });

    const dialogVisible = ref(false);

    const load = async () => {
      loading.value = true;
      try {
        const response = await getModuleListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = response.list;
        pagination.total = response.total;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const onSearch = () => {
      pagination.page = 1;
      load();
    };

    const openCreate = () => {
      dialogVisible.value = true;
    };

    const openDetail = (row: ModuleItem) => {
      router.push(`/admin/modules/${row.id}`);
    };

    const handleDelete = async (row: ModuleItem) => {
      try {
        await ElMessageBox.confirm(`确定删除模块「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteModuleApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '编码/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索模块编码/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '状态',
        value: 'status',
        default: searchForm.status,
        type: 'select',
        width: '130px',
        options: [
          { label: '启用', value: 'enabled' },
          { label: '停用', value: 'disabled' },
        ],
        props: {
          clearable: true,
          placeholder: '全部状态',
        },
      },
    ]);

    // 固定列收窄，名称 / 描述用 minWidth 吸收宽屏剩余空间；总宽约 1150，1440 屏不会把时间列挤出可视区
    const columns: ITableColumn[] = [
      { field: 'code', title: '模块编码', width: 180 },
      { field: 'name', title: '模块名称', minWidth: 150, align: 'left', slots: { default: 'name' } },
      { field: 'status', title: '状态', width: 76, slots: { default: 'status' } },
      { field: 'leader', title: '负责人', width: 120, slots: { default: 'leader' } },
      { field: 'description', title: '描述', minWidth: 160, align: 'left', slots: { default: 'description' } },
      { field: 'envs', title: '环境', width: 92, align: 'center', slots: { default: 'envs' } },
      // TableGrid 按 column.field 匹配插槽名，插槽必须与 field 同名
      { field: 'styleSetIds', title: '样式集', width: 68, align: 'center', slots: { default: 'styleSetIds' } },
      { field: 'createdAt', title: '创建时间', width: 148 },
      { field: 'updatedAt', title: '更新时间', width: 148 },
      { field: 'action', title: '操作', width: 128, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(load);

    // Page 自带 flex-column 与 gap:10px，gap-3 需要 ! 覆盖
    return () => (
      <Page
        class="gap-3!"
        v-slots={{
          header: () => (
            <Card padding="16px">
              <SearchForm title="模块管理" modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class="flex-1 min-h-0" padding="16px">
          <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
            {{
              'grid-header': () => (
                <div class="flex w-full items-center gap-2">
                  <div class="text-[12px] text-foreground-secondary">共 {pagination.total} 个模块</div>
                  <div class="flex-1" />
                  <Button type="primary" onClick={openCreate}>
                    <Plus />
                    新建模块
                  </Button>
                </div>
              ),
              'grid-footer': () => (
                <Pagination
                  modelValue={pagination}
                  pageSizes={[10, 20, 50]}
                  layout="total, sizes, prev, pager, next, jumper"
                  onChange={(page: number, pageSize: number) => {
                    pagination.page = page;
                    pagination.pageSize = pageSize;
                    load();
                  }}
                />
              ),
              default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    name: ({ row }: any) => (
                      <div class="flex min-w-0 items-center gap-2">
                        <span class="flex size-6 shrink-0 items-center justify-center rounded bg-background-emphasis text-[12px] font-medium text-foreground-secondary">
                          {renderModuleIcon(row)}
                        </span>
                        <span class="truncate text-[13px] font-medium text-foreground-emphasis" title={row.name}>
                          {row.name}
                        </span>
                      </div>
                    ),
                    status: ({ row }: any) => (
                      <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                        {STATUS_LABEL[row.status] || row.status}
                      </ElTag>
                    ),
                    leader: ({ row }: any) => row.leader || '—',
                    description: ({ row }: any) => (
                      <span class="block truncate text-left" title={row.description}>
                        {row.description || '—'}
                      </span>
                    ),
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
                      row.styleSetIds?.length ? (
                        <ElTag size="small" type="info">
                          {row.styleSetIds.length} 个
                        </ElTag>
                      ) : (
                        <span class="text-foreground-secondary">—</span>
                      ),
                    action: ({ row }: any) => (
                      <ElSpace>
                        <Button size="small" link type="primary" onClick={() => openDetail(row)}>
                          <Settings2 />
                          配置
                        </Button>
                        <Button size="small" link type="danger" onClick={() => handleDelete(row)}>
                          <Trash2 />
                          删除
                        </Button>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
            }}
          </VxeGridWrap>
        </Card>

        <ModuleFormDialog v-model={dialogVisible.value} onSaved={load} />
      </Page>
    );
  },
});
