import { ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { DataSource, DataSourceStatus } from '@free-code/types';
import { deleteDataSourceApi, getDataSourceDetailApi, getDataSourceListApi } from '@/api';
import { useListQuery } from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import type { DataSourceRowActions } from '../types';

/** 数据源列表：分页、搜索、模块选项与增删改入口 */
export const useDataSourceList = () => {
  const dataSourceQuery = useListQuery<
    DataSource,
    { keyword: string; moduleIds: string[]; status: DataSourceStatus | '' }
  >({
    fetcher: (params) => getDataSourceListApi(params),
    initialQuery: () => ({ keyword: '', moduleIds: [], status: '' }),
  });

  const { modules, options: moduleOptions, moduleName } = useModuleOptions();

  const dialogVisible = ref(false);
  const editing = ref<DataSource | null>(null);

  const openCreate = () => {
    editing.value = null;
    dialogVisible.value = true;
  };

  /** contract 只在 detail 返回（list 不带），编辑前先取详情，否则保存会把契约显示成未配置 */
  const openEdit = async (row: DataSource) => {
    try {
      editing.value = (await getDataSourceDetailApi(row.id)) ?? row;
    } catch {
      // 详情失败仍允许编辑基础字段；此时 contract 为 null，保存不会覆盖服务端契约
      editing.value = row;
    }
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
      dataSourceQuery.load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const actions: DataSourceRowActions = {
    create: openCreate,
    edit: openEdit,
    remove: handleDelete,
  };

  return { ...dataSourceQuery, modules, moduleOptions, moduleName, dialogVisible, editing, actions };
};
