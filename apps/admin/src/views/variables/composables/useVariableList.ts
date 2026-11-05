import { ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ModuleVariable, ModuleVariableType } from '@free-code/types';
import { deleteVariableApi, getVariableListApi } from '@/api';
import { useListQuery } from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import type { VariableRowActions } from '../types';

/** 模块变量列表：分页、搜索、模块选项与增删改入口 */
export const useVariableList = () => {
  const variableQuery = useListQuery<
    ModuleVariable,
    { keyword: string; moduleIds: string[]; valueType: ModuleVariableType | '' }
  >({
    fetcher: (params) => getVariableListApi(params),
    initialQuery: () => ({ keyword: '', moduleIds: [], valueType: '' }),
  });

  const { modules, options: moduleOptions, moduleName } = useModuleOptions();

  const dialogVisible = ref(false);
  const editing = ref<ModuleVariable | null>(null);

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
      variableQuery.load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const actions: VariableRowActions = {
    create: openCreate,
    edit: openEdit,
    remove: handleDelete,
  };

  return { ...variableQuery, modules, moduleOptions, moduleName, dialogVisible, editing, actions };
};
