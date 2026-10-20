import { defineComponent, reactive, ref, onMounted, computed } from 'vue';
import { ElButton, ElMessage, ElMessageBox, ElSpace, ElTag, ElSwitch, ElPopconfirm } from 'element-plus';
import { css } from '@emotion/css';
import type {
  ComponentAsset,
  ComponentConfigItem,
  ComponentConfigSource,
  ComponentStatus,
  ComponentVisibility,
  ModuleItem,
} from '@free-code/types';
import {
  deleteComponentApi,
  getComponentConfigListApi,
  getComponentListApi,
  getModuleListApi,
  updateComponentConfigApi,
  updateComponentStatusApi,
} from '@/api';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import {
  Card,
  Page,
  PageTabs,
  Pagination,
  SearchForm,
  TabPanelPage,
  type FormSchemaItem,
  type PageTabsItem,
} from '@free-code/ui';
import ComponentFormDialog from './components/ComponentFormDialog';
import ChildTypesDialog from './components/ChildTypesDialog';

/* ======================== 常量映射 ======================== */

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  offline: '已下线',
  deprecated: '已废弃',
};
const STATUS_TAG: Record<ComponentStatus, 'warning' | 'success' | 'info' | 'danger'> = {
  draft: 'warning',
  published: 'success',
  offline: 'info',
  deprecated: 'danger',
};
const VISIBILITY_LABEL: Record<ComponentVisibility, string> = {
  platform: '平台内置',
  shared: '团队共享',
  module: '模块私有',
};
const VISIBILITY_TAG: Record<ComponentVisibility, 'danger' | 'warning' | 'primary'> = {
  platform: 'danger',
  shared: 'warning',
  module: 'primary',
};
const SOURCE_LABEL: Record<ComponentConfigSource, string> = { system: '系统组件', custom: '自定义' };
const SOURCE_TAG: Record<ComponentConfigSource, 'success' | 'warning'> = { system: 'success', custom: 'warning' };
const GROUP_OPTIONS = [
  { label: '场景组件', value: 'Scene' },
  { label: '布局容器', value: 'Layouts' },
  { label: '表单组件', value: 'Form' },
  { label: '布局组件', value: 'LayoutComp' },
  { label: '图表组件', value: 'Charts' },
  { label: '功能组件', value: 'Functional' },
  { label: '基础组件', value: 'BasicComp' },
];

/** 查询卡片紧贴在页签栏下方，下圆角与页签栏上半圆角拼成整体 */

/* ======================== 系统组件 Tab ======================== */

const SystemTab = defineComponent({
  name: 'SystemTab',
  setup() {
    const loading = ref(false);
    const allList = ref<ComponentConfigItem[]>([]);
    const searchForm = reactive({ groupName: '', keyword: '' });
    const childTypesVisible = ref(false);
    const editingItem = ref<ComponentConfigItem | null>(null);

    const filteredList = computed(() => {
      let list = allList.value;
      if (searchForm.groupName) list = list.filter((configItem) => configItem.groupName === searchForm.groupName);
      if (searchForm.keyword) {
        const keyword = searchForm.keyword.trim().toLowerCase();
        list = list.filter(
          (configItem) =>
            configItem.type.toLowerCase().includes(keyword) || (configItem.name || '').toLowerCase().includes(keyword),
        );
      }
      return list;
    });

    const load = async () => {
      loading.value = true;
      try {
        // 该接口返回**裸数组**（不是 { list, total }），所以这里拿到的是列表本身，别再叫它 response
        const configList = await getComponentConfigListApi({ source: 'system' });
        allList.value = configList || [];
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const onSearch = () => {};

    const handleToggleDisabled = async (row: ComponentConfigItem) => {
      try {
        await updateComponentConfigApi(row.id, { disabled: !row.disabled });
        row.disabled = !row.disabled;
        ElMessage.success(row.disabled ? '已禁用' : '已启用');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const openChildTypes = (row: ComponentConfigItem) => {
      editingItem.value = row;
      childTypesVisible.value = true;
    };

    /**
     * `childTypes` 后端是**扁平**的 string[]（允许拖入的子组件类型），不是按插槽分组的对象。
     * null / 空数组 = 不限制。
     */
    const childTypesSummary = (childTypes: string[] | null): string => {
      if (!childTypes || childTypes.length === 0) return '不限制';
      const shown = childTypes.slice(0, 3).join('、');
      return childTypes.length > 3 ? `${shown} 等 ${childTypes.length} 个` : shown;
    };

    const searchProps: FormSchemaItem[] = [
      {
        label: '分组',
        value: 'groupName',
        default: searchForm.groupName,
        type: 'select',
        width: '150px',
        options: [{ label: '全部', value: '' }, ...GROUP_OPTIONS],
        props: { clearable: true, placeholder: '全部' },
        change: onSearch,
      },
      {
        label: '编码/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '200px',
        props: {
          clearable: true,
          placeholder: '搜索 type 或名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
    ];

    const columns: ITableColumn[] = [
      { field: 'type', title: '组件编码', width: 150 },
      { field: 'name', title: '显示名称', width: 130 },
      { field: 'groupName', title: '分组', width: 110 },
      { field: 'sort', title: '排序', width: 70, align: 'center' },
      { field: 'childTypes', title: '子组件限制', width: 200, slots: { default: 'childTypes' } },
      { field: 'disabled', title: '启用', width: 80, align: 'center', slots: { default: 'disabled' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    onMounted(() => load());

    return () => (
      <TabPanelPage>
        {{
          header: () => (
            <Card borderRadius="0 0 10px 10px" padding="16px">
              <SearchForm modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
          default: () => (
            <div class={css({ display: 'flex', flexDirection: 'column', height: '100%' })}>
              <Card class={css({ flex: 1, minHeight: 0 })} padding="16px">
                <VxeGridWrap columns={columns} data={filteredList.value} loading={loading.value} autoHeight>
                  {{
                    default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                      <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                        {{
                          childTypes: ({ row }: any) => (
                            <ElSpace>
                              <ElTag size="small" type={row.childTypes?.length ? 'warning' : 'info'}>
                                {childTypesSummary(row.childTypes)}
                              </ElTag>
                              <ElButton size="small" link type="primary" onClick={() => openChildTypes(row)}>
                                查看
                              </ElButton>
                            </ElSpace>
                          ),
                          disabled: ({ row }: any) => (
                            <ElSwitch
                              modelValue={!row.disabled}
                              onUpdate:modelValue={() => handleToggleDisabled(row)}
                              size="small"
                            />
                          ),
                        }}
                      </TableGrid>
                    ),
                  }}
                </VxeGridWrap>
              </Card>
              {/* 只读弹窗：后端 childTypes 无法表达插槽维度，这里不再有保存动作，也就无需保存后重载 */}
              <ChildTypesDialog v-model={childTypesVisible.value} item={editingItem.value} />
            </div>
          ),
        }}
      </TabPanelPage>
    );
  },
});

/* ======================== 自定义组件 Tab ======================== */

const CustomTab = defineComponent({
  name: 'CustomTab',
  setup() {
    const loading = ref(false);
    const list = ref<ComponentAsset[]>([]);
    const modules = ref<ModuleItem[]>([]);
    const pagination = reactive({ page: 1, total: 0, pageSize: 10 });
    const searchForm = reactive({ keyword: '', moduleId: '', status: '' as ComponentStatus | '' });

    const dialogVisible = ref(false);
    const editing = ref<ComponentAsset | null>(null);

    const moduleName = (id?: string | null): string => {
      if (!id) return '—';
      return modules.value.find((module) => module.id === id)?.name || id;
    };

    const load = async () => {
      loading.value = true;
      try {
        const response = await getComponentListApi({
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

    const openEdit = (row: ComponentAsset) => {
      editing.value = row;
      dialogVisible.value = true;
    };

    const statusActions = (row: ComponentAsset) => {
      const items: { label: string; type: 'primary' | 'warning' | 'danger'; action: () => void }[] = [];
      if (row.status === 'draft' || row.status === 'offline') {
        items.push({
          label: '发布',
          type: 'primary',
          action: () => onStatus(row, 'published', `发布「${row.name}」？发布后版本 +1，编辑器可拖入使用。`),
        });
      }
      if (row.status === 'published') {
        items.push({
          label: '下线',
          type: 'warning',
          action: () => onStatus(row, 'offline', `下线「${row.name}」？下线后编辑器不再可拖入。`),
        });
      }
      if (row.status === 'published' || row.status === 'offline') {
        items.push({
          label: '废弃',
          type: 'danger',
          action: () => onStatus(row, 'deprecated', `废弃「${row.name}」？废弃为终态，不可恢复。`),
        });
      }
      return items;
    };

    const onStatus = async (row: ComponentAsset, status: ComponentStatus, confirmText: string) => {
      try {
        await ElMessageBox.confirm(confirmText, '状态变更确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await updateComponentStatusApi(row.id, status);
        ElMessage.success('操作成功');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const handleDelete = async (row: ComponentAsset) => {
      try {
        await ElMessageBox.confirm(`确定删除组合组件「${row.name}」吗？`, '删除确认', { type: 'warning' });
      } catch {
        return;
      }
      try {
        await deleteComponentApi(row.id);
        ElMessage.success('已删除');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    };

    const searchProps: FormSchemaItem[] = [
      {
        label: '编码/名称',
        value: 'keyword',
        default: searchForm.keyword,
        type: 'input',
        width: '220px',
        props: {
          clearable: true,
          placeholder: '搜索组件编码/名称',
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Enter') onSearch();
          },
        },
      },
      {
        label: '所属模块',
        value: 'moduleId',
        default: searchForm.moduleId,
        type: 'select',
        width: '180px',
        options: [
          { label: '全部', value: 'all' },
          ...modules.value.map((module) => ({ label: module.name, value: module.id })),
        ],
        props: { clearable: true, filterable: true, placeholder: '全部' },
        change: onSearch,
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
          { label: '已废弃', value: 'deprecated' },
        ],
        props: { clearable: true, placeholder: '全部状态' },
        change: onSearch,
      },
    ];

    const columns: ITableColumn[] = [
      { field: 'code', title: '组件编码', width: 150 },
      { field: 'name', title: '组件名称', width: 150 },
      { field: 'moduleId', title: '所属模块', width: 150, slots: { default: 'moduleId' } },
      { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 70, align: 'center' },
      { field: 'updatedAt', title: '更新时间', width: 175 },
      { field: 'action', title: '操作', width: 220, fixed: 'right', slots: { default: 'action' } },
    ];

    onMounted(async () => {
      load();
      try {
        const response = await getModuleListApi({ page: 1, pageSize: 100 });
        modules.value = response.list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    });

    return () => (
      <TabPanelPage>
        {{
          header: () => (
            <Card borderRadius="0 0 10px 10px" padding="16px">
              <SearchForm modelValue={searchForm} schema={searchProps} onSearch={onSearch} />
            </Card>
          ),
          default: () => (
            <div class={css({ display: 'flex', flexDirection: 'column', height: '100%' })}>
              <Card class={css({ flex: 1, minHeight: 0 })} padding="16px">
                <VxeGridWrap columns={columns} data={list.value} loading={loading.value} autoHeight>
                  {{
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
                          moduleId: ({ row }: any) => (
                            <ElTag size="small" type="primary">
                              {moduleName(row.moduleId)}
                            </ElTag>
                          ),
                          visibility: ({ row }: any) => (
                            <ElTag size="small" type={VISIBILITY_TAG[row.visibility] || 'info'}>
                              {VISIBILITY_LABEL[row.visibility] || row.visibility}
                            </ElTag>
                          ),
                          status: ({ row }: any) => (
                            <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                              {STATUS_LABEL[row.status] || row.status}
                            </ElTag>
                          ),
                          action: ({ row }: any) => (
                            <ElSpace>
                              <ElButton size="small" link type="primary" onClick={() => openEdit(row)}>
                                编辑
                              </ElButton>
                              {statusActions(row).map((item) => (
                                <ElButton size="small" link type={item.type} onClick={item.action}>
                                  {item.label}
                                </ElButton>
                              ))}
                              {row.status !== 'published' && (
                                <ElButton size="small" link type="danger" onClick={() => handleDelete(row)}>
                                  删除
                                </ElButton>
                              )}
                            </ElSpace>
                          ),
                        }}
                      </TableGrid>
                    ),
                  }}
                </VxeGridWrap>
              </Card>
              <ComponentFormDialog
                v-model={dialogVisible.value}
                component={editing.value}
                modules={modules.value}
                onSaved={load}
              />
            </div>
          ),
        }}
      </TabPanelPage>
    );
  },
});

/* ======================== 主页面：双 Tab ======================== */

export default defineComponent({
  name: 'ComponentManage',
  setup() {
    const activeTab = ref('system');
    const tabList: PageTabsItem[] = [
      { label: '系统组件', value: 'system', component: SystemTab },
      { label: '自定义组件', value: 'custom', component: CustomTab },
    ];

    return () => (
      <Page>
        <PageTabs v-model={activeTab.value} pageList={tabList} />
      </Page>
    );
  },
});
