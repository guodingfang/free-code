import { defineComponent, reactive, ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag } from 'element-plus';
import { Plus, Delete } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { PageMeta, PageStatus, ModuleItem } from '@free-code/types';
import {
  copyPageApi,
  getModuleListApi,
  getPageListApi,
  offlinePageApi,
  publishPageApi,
  saveAsTemplateApi,
  softDeletePageApi,
} from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { useUserStore } from '@free-code/store';
import { openEditor, openPreview } from '@/utils/open';
import NewPageDialog from './components/NewPageDialog';
import VersionHistoryDialog from './components/VersionHistoryDialog';
import PageDetailDialog from './components/PageDetailDialog';
import { Card, Page, Pagination, SearchForm, type FormSchemaItem } from '@free-code/ui';

const STATUS_LABEL: Record<string, string> = { draft: '草稿', published: '已发布', offline: '已下线' };
const STATUS_TAG: Record<string, string> = { draft: 'info', published: 'success', offline: 'warning' };

export default defineComponent({
  name: 'PageManage',
  setup() {
    const router = useRouter();
    const userStore = useUserStore();

    const loading = ref(false);
    const list = ref<PageMeta[]>([]);
    const modules = ref<ModuleItem[]>([]);

    // 弹窗状态（内容封装在独立组件中）
    const newDialogVisible = ref(false);
    const versionDialogVisible = ref(false);
    const versionDialogPageId = ref('');
    const detailVisible = ref(false);
    const detailPage = ref<PageMeta | null>(null);

    // 分页数据（Pagination 组件模型，唯一数据源）
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

    // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
    const searchForm = reactive({ keyword: '', status: '' as PageStatus | '' });

    const load = async () => {
      loading.value = true;
      try {
        const { list: pageList, total } = await getPageListApi({
          ...searchForm,
          page: pagination.page,
          pageSize: pagination.pageSize,
        });
        list.value = pageList;
        pagination.total = total;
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

    const loadModules = async () => {
      try {
        const { list: moduleList } = await getModuleListApi({ page: 1, pageSize: 100 });
        modules.value = moduleList;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };
    // 归属模块名称由后端随列表行一并返回（moduleName），这里不用再查模块表比对 id

    const searchProps = reactive<FormSchemaItem[]>([
      {
        label: '页面名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索页面名称',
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
          { label: '草稿', value: 'draft' },
          { label: '已发布', value: 'published' },
          { label: '已下线', value: 'offline' },
        ],
        props: {
          clearable: true,
          placeholder: '全部状态',
        },
        change: onSearch,
      },
    ]);

    const handleEdit = (row: PageMeta) => openEditor(row.id);
    const handlePreview = (row: PageMeta) => openPreview(row.id);

    const handleDetail = (row: PageMeta) => {
      detailPage.value = row;
      detailVisible.value = true;
    };

    const handleCopy = async (row: PageMeta) => {
      try {
        const copied = await copyPageApi(row.id, userStore.name);
        ElMessage.success(`已复制为「${copied.name}」`);
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handlePublish = async (row: PageMeta) => {
      try {
        const published = await publishPageApi(row.id, userStore.name);
        ElMessage.success('发布成功，版本 v' + published.version);
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleOffline = async (row: PageMeta) => {
      try {
        await offlinePageApi(row.id, userStore.name);
        ElMessage.success('已下线');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleDelete = async (row: PageMeta) => {
      try {
        await ElMessageBox.confirm(`确定删除页面「${row.name}」吗？删除后可在回收站恢复。`, '删除确认', {
          type: 'warning',
        });
      } catch {
        return;
      }
      try {
        await softDeletePageApi(row.id, userStore.name);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
        return;
      }
      ElMessage.success('已移入回收站');
      load();
    };

    const handleSaveAsTemplate = async (row: PageMeta) => {
      try {
        const template = await saveAsTemplateApi(row.id, userStore.name);
        ElMessage.success(`已另存为模板「${template.name}」`);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const openVersions = (row: PageMeta) => {
      versionDialogPageId.value = row.id;
      versionDialogVisible.value = true;
    };

    const columns: ITableColumn[] = [
      { field: 'name', title: '页面名称', minWidth: 180, align: 'left' },
      // 归属模块名称由后端随列表行一并返回（moduleName），直接按列渲染，不用再查模块表
      {
        field: 'moduleName',
        title: '归属模块',
        width: 130,
        formatter: ({ cellValue }: { cellValue?: string | null }) => cellValue || '—',
      },
      { field: 'status', title: '状态', width: 100, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 80 },
      { field: 'author', title: '作者', width: 110 },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 400, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(() => {
      load();
      loadModules();
    });

    // 从 editor 新标签页切回来时自动刷新列表（按当前 query 重拉，翻页/搜索态保留）。
    // 用 visibilitychange 而不是 window focus：后者在「点击页面让窗口重新获得焦点」时也会触发
    // （典型场景：从外部窗口/独立 DevTools 点回页面），于是「点查询」会看到两条 /pages/list。
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    onUnmounted(() => document.removeEventListener('visibilitychange', onVisibilityChange));

    return () => (
      <Page
        class={css({ height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' })}
        autoContentHeight={true}
        v-slots={{
          header: () => (
            <Card padding="20px">
              <SearchForm modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
        }}
      >
        <Card class={css({ flex: 1, height: '100%', minHeight: 0 })} padding="20px">
          <VxeGridWrap
            columns={columns}
            data={list.value}
            loading={loading.value}
            autoHeight
            v-slots={{
              default: ({ dynamicColumns, dynamicData, dynamicOptions }) => (
                <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                  {{
                    status: ({ row }: any) => (
                      <ElTag type={STATUS_TAG[row.status] as any} size="small">
                        {STATUS_LABEL[row.status]}
                      </ElTag>
                    ),
                    action: ({ row }: any) => (
                      <ElSpace>
                        <ElButton size="small" link onClick={() => handleDetail(row)}>
                          查看
                        </ElButton>
                        <ElButton size="small" link type="primary" onClick={() => handleEdit(row)}>
                          编辑
                        </ElButton>
                        <ElButton size="small" link onClick={() => handlePreview(row)}>
                          预览
                        </ElButton>
                        <ElButton size="small" link onClick={() => handleCopy(row)}>
                          复制
                        </ElButton>
                        {row.status === 'published' ? (
                          <ElButton size="small" link type="warning" onClick={() => handleOffline(row)}>
                            下线
                          </ElButton>
                        ) : (
                          <ElButton size="small" link type="success" onClick={() => handlePublish(row)}>
                            发布
                          </ElButton>
                        )}
                        {row.status === 'published' && (
                          <ElButton size="small" link onClick={() => handleSaveAsTemplate(row)}>
                            存模板
                          </ElButton>
                        )}
                        <ElButton size="small" link onClick={() => openVersions(row)}>
                          版本
                        </ElButton>
                        <ElButton
                          size="small"
                          link
                          type="danger"
                          v-auth="'pages.delete'"
                          onClick={() => handleDelete(row)}
                        >
                          删除
                        </ElButton>
                      </ElSpace>
                    ),
                  }}
                </TableGrid>
              ),
              'grid-header': () => (
                <>
                  <ElButton type="primary" onClick={() => (newDialogVisible.value = true)}>
                    <Plus />
                    新建页面
                  </ElButton>
                  <ElButton link type="warning" onClick={() => router.push('/admin/pages/trash')}>
                    <Delete />
                    回收站
                  </ElButton>
                </>
              ),
              'grid-footer': () => (
                <Pagination
                  modelValue={pagination}
                  onChange={(page: number, pageSize: number) => {
                    pagination.page = page;
                    pagination.pageSize = pageSize;
                    load();
                  }}
                />
              ),
            }}
          />
        </Card>

        <NewPageDialog
          v-model={newDialogVisible.value}
          modules={modules.value}
          onCreated={(id: string) => {
            openEditor(id);
            load();
          }}
        />
        <VersionHistoryDialog
          v-model={versionDialogVisible.value}
          pageId={versionDialogPageId.value}
          onRolledBack={load}
        />

        <PageDetailDialog
          v-model={detailVisible.value}
          page={detailPage.value}
          modules={modules.value}
          onSaved={load}
        />
      </Page>
    );
  },
});
