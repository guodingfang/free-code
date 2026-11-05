import { ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ComponentCategory, ComponentStatus, ComponentVO } from '@free-code/types';
import { deleteComponentApi, getComponentListApi, importComponentsApi, updateComponentStatusApi } from '@/api';
import { useListQuery } from '@/components/list';
import { buildSystemComponentImportItems } from '../utils';

/** 组件管理页签：按类别分页加载，元数据编辑、状态流转与删除 */
export const useComponents = (category: ComponentCategory) => {
  const syncing = ref(false);

  const dialogVisible = ref(false);
  const editing = ref<ComponentVO | null>(null);
  const childTypesVisible = ref(false);
  const editingChildTypes = ref<ComponentVO | null>(null);

  const componentList = useListQuery<ComponentVO, { keyword: string; groupName: string; status: ComponentStatus | '' }>(
    {
      fetcher: (params) =>
        getComponentListApi({
          ...params,
          status: params.status || undefined,
          type: category,
          includeContent: category === 'composite' ? 1 : 0,
        }),
      initialQuery: () => ({ keyword: '', groupName: '', status: '' }),
    },
  );

  const openEdit = (row: ComponentVO) => {
    editing.value = row;
    dialogVisible.value = true;
  };

  const openChildTypes = (row: ComponentVO) => {
    editingChildTypes.value = row;
    childTypesVisible.value = true;
  };

  /** 系统组件真值在代码里：全量按 code upsert，刷新后即可看到补齐的描述符 */
  const syncSystemComponents = async () => {
    if (syncing.value) return;
    const items = buildSystemComponentImportItems();
    if (items.length === 0) {
      ElMessage.warning('没有可同步的系统组件');
      return;
    }
    try {
      await ElMessageBox.confirm(
        `将以 packages/components 中的 Schema 覆盖 ${items.length} 个系统组件的描述符，确定同步吗？`,
        '同步系统组件',
        { type: 'info', confirmButtonText: '同步', cancelButtonText: '取消' },
      );
    } catch {
      return;
    }
    syncing.value = true;
    try {
      const result = await importComponentsApi({ items });
      ElMessage.success(`同步完成：新建 ${result.created} 个，更新 ${result.updated} 个`);
      componentList.load();
    } catch {
      /* 传输层 / 业务错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      syncing.value = false;
    }
  };

  /** 后端只有启用 / 停用快捷动作；下线、废弃在编辑弹窗里改 */
  const statusActions = (row: ComponentVO) => {
    const items: {
      key: 'enable' | 'disable';
      label: string;
      type: 'primary' | 'warning';
      action: () => void;
    }[] = [];
    if (row.status === 1) {
      items.push({
        key: 'disable',
        label: '停用',
        type: 'warning',
        action: () => onStatus(row, 0, `停用「${row.name}」？停用后编辑器不再可拖入使用。`),
      });
    } else {
      items.push({
        key: 'enable',
        label: '启用',
        type: 'primary',
        action: () => onStatus(row, 1, `启用「${row.name}」？启用后编辑器可拖入使用。`),
      });
    }
    return items;
  };

  const onStatus = async (row: ComponentVO, status: ComponentStatus, confirmText: string) => {
    try {
      await ElMessageBox.confirm(confirmText, '状态变更确认', { type: 'warning' });
    } catch {
      return;
    }
    try {
      await updateComponentStatusApi(row, status);
      ElMessage.success('操作成功');
      componentList.load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  const handleDelete = async (row: ComponentVO) => {
    try {
      await ElMessageBox.confirm(
        `确定删除组件「${row.name}」吗？描述符 / 组合结构会一并清理，删除后无法恢复。`,
        '删除确认',
        { type: 'warning' },
      );
    } catch {
      return;
    }
    try {
      await deleteComponentApi(row.id);
      ElMessage.success('已删除');
      componentList.load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  return {
    ...componentList,
    syncing,
    dialogVisible,
    editing,
    childTypesVisible,
    editingChildTypes,
    openEdit,
    openChildTypes,
    syncSystemComponents,
    statusActions,
    handleDelete,
  };
};
