import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { DataSource, DataSourceStatus, ModuleItem } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { deleteDataSourceApi, getDataSourceListApi, getModuleListApi } from '@/api';
import { STATUS_OPTIONS } from '../constants';
import type { DataSourceRowActions } from '../types';

/** 数据源列表：分页、搜索、模块选项与增删改入口 */
export const useDataSourceList = () => {
  const loading = ref(false);
  const list = ref<DataSource[]>([]);
  const modules = ref<ModuleItem[]>([]);

  // 分页数据（Pagination 组件模型，唯一数据源）
  const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

  // 搜索表单（SearchForm 封装，schema 驱动，只存查询字段）
  const searchForm = reactive({ keyword: '', moduleIds: [] as string[], status: '' as DataSourceStatus | '' });

  // 弹窗状态（内容封装在独立组件中）
  const dialogVisible = ref(false);
  const editing = ref<DataSource | null>(null);

  const moduleName = (id?: string | null): string => {
    if (!id) return '—';
    return modules.value.find((module) => module.id === id)?.name || id;
  };

  const load = async () => {
    loading.value = true;
    try {
      const { list: dataSourceList, total } = await getDataSourceListApi({
        ...searchForm,
        page: pagination.page,
        pageSize: pagination.pageSize,
      });
      list.value = dataSourceList;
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

  const openCreate = () => {
    editing.value = null;
    dialogVisible.value = true;
  };

  const openEdit = (row: DataSource) => {
    editing.value = row;
    dialogVisible.value = true;
  };

  const handleDelete = async (row: DataSource) => {
    try {
      await ElMessageBox.confirm(`确定删除数据源「${row.name}」吗？`, '删除确认', { type: 'warning' });
    } catch {
      return;
    }
    try {
      await deleteDataSourceApi(row.id);
      ElMessage.success('已删除');
      load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  /**
   * 搜索项 schema：模块是 onMounted 里异步拉回来的，所以必须是 computed ——
   * 在 setup 里一次性建好的话，「所属模块」下拉只会在模块还没加载时算一次，结果永远为空。
   * default 写死字面量（而不是读 searchForm 当前值），否则重新计算后 SearchForm 的「重置」
   * 会把当前值当成默认值。
   */
  const searchProps = computed<FormSchemaItem[]>(() => [
    {
      label: '编码/名称',
      value: 'keyword',
      default: '',
      type: 'input',
      width: '220px',
      props: {
        clearable: true,
        placeholder: '搜索数据源编码/名称',
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') onSearch();
        },
      },
    },
    {
      label: '所属模块',
      value: 'moduleIds',
      default: [],
      type: 'select',
      width: '180px',
      options: modules.value.map((module) => ({ label: module.name, value: module.id })),
      props: {
        multiple: true,
        collapseTags: true,
        clearable: true,
        filterable: true,
        placeholder: '全部',
      },
      change: onSearch,
    },
    {
      label: '状态',
      value: 'status',
      default: '',
      type: 'select',
      width: '130px',
      options: STATUS_OPTIONS,
      props: {
        clearable: true,
        placeholder: '全部状态',
      },
      change: onSearch,
    },
  ]);

  const actions: DataSourceRowActions = {
    create: openCreate,
    edit: openEdit,
    remove: handleDelete,
  };

  onMounted(async () => {
    load();
    try {
      const { list: moduleList } = await getModuleListApi({ page: 1, pageSize: 100 });
      modules.value = moduleList;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  });

  return {
    loading,
    list,
    modules,
    pagination,
    searchForm,
    searchProps,
    dialogVisible,
    editing,
    moduleName,
    load,
    onSearch,
    actions,
  };
};
