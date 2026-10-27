import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ModuleItem, ModuleVariable, ModuleVariableType } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { deleteVariableApi, getModuleListApi, getVariableListApi } from '@/api';
import { VALUE_TYPE_OPTIONS } from '../constants';
import type { VariableRowActions } from '../types';

/** 模块变量列表：分页、搜索、模块选项与增删改入口 */
export const useVariableList = () => {
  const loading = ref(false);
  const list = ref<ModuleVariable[]>([]);
  const modules = ref<ModuleItem[]>([]);

  const pagination = reactive({ page: 1, total: 0, pageSize: 10 });

  const searchForm = reactive({ keyword: '', moduleIds: [] as string[], valueType: '' as ModuleVariableType | '' });

  const dialogVisible = ref(false);
  const editing = ref<ModuleVariable | null>(null);

  const moduleName = (id?: string | null): string => {
    if (!id) return '—';
    return modules.value.find((module) => module.id === id)?.name || id;
  };

  const load = async () => {
    loading.value = true;
    try {
      const { list: variableList, total } = await getVariableListApi({
        ...searchForm,
        page: pagination.page,
        pageSize: pagination.pageSize,
      });
      list.value = variableList;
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

  const openEdit = (row: ModuleVariable) => {
    editing.value = row;
    dialogVisible.value = true;
  };

  const handleDelete = async (row: ModuleVariable) => {
    try {
      await ElMessageBox.confirm(`确定删除模块变量「${row.name}」吗？`, '删除确认', { type: 'warning' });
    } catch {
      return;
    }
    try {
      await deleteVariableApi(row.id);
      ElMessage.success('已删除');
      load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  /**
   * 搜索项 schema：模块是 onMounted 里异步拉回来的，所以必须是 computed ——
   * 原先用 reactive 在 setup 里一次性建好，「所属模块」下拉只会在模块还没加载时
   * 算一次，结果永远只剩下一个「全部」。default 写死空串（而不是读 searchForm 当前值），
   * 否则重新计算后 SearchForm 的「重置」会把当前值当成默认值。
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
        placeholder: '搜索变量编码/名称',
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
      label: '值类型',
      value: 'valueType',
      default: '',
      type: 'select',
      width: '130px',
      options: VALUE_TYPE_OPTIONS,
      props: {
        clearable: true,
        placeholder: '全部类型',
      },
      change: onSearch,
    },
  ]);

  const actions: VariableRowActions = {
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
