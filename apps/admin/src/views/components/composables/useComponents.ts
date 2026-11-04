import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ComponentCategory, ComponentStatus, ComponentVO } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { deleteComponentApi, getComponentListApi, importComponentsApi, updateComponentStatusApi } from '@/api';
import { GROUP_OPTIONS } from '../constants';
import { componentStatusOptions } from '../tableColumns';
import { buildSystemComponentImportItems } from '../utils';

/** 组件管理页签：按类别分页加载，元数据编辑、状态流转与删除 */
export const useComponents = (category: ComponentCategory) => {
  const loading = ref(false);
  const syncing = ref(false);
  const list = ref<ComponentVO[]>([]);
  const pagination = reactive({ page: 1, total: 0, pageSize: 10 });
  const searchForm = reactive({ keyword: '', status: '' as ComponentStatus | '', groupName: '' });

  const dialogVisible = ref(false);
  const editing = ref<ComponentVO | null>(null);
  const childTypesVisible = ref(false);
  const editingChildTypes = ref<ComponentVO | null>(null);

  const load = async () => {
    loading.value = true;
    try {
      const response = await getComponentListApi({
        page: pagination.page,
        pageSize: pagination.pageSize,
        keyword: searchForm.keyword.trim() || undefined,
        type: category,
        status: searchForm.status === '' ? undefined : searchForm.status,
        groupName: searchForm.groupName || undefined,
        includeContent: category === 'composite' ? 1 : 0,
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
      load();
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
      load();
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
      load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    }
  };

  // default 写死字面量而不是读 searchForm 当前值：computed 重新求值后会把当前值当默认值，SearchForm 的「重置」就失效了
  const searchProps = computed<FormSchemaItem[]>(() => [
    {
      label: '组件名称',
      value: 'keyword',
      default: '',
      type: 'input',
      width: '220px',
      props: {
        clearable: true,
        placeholder: '搜索组件名称',
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter') onSearch();
        },
      },
    },
    {
      label: '所属分组',
      value: 'groupName',
      default: '',
      type: 'select',
      width: '150px',
      options: GROUP_OPTIONS,
      props: { clearable: true, placeholder: '全部分组' },
    },
    {
      label: '状态',
      value: 'status',
      default: '',
      type: 'select',
      width: '130px',
      options: componentStatusOptions,
      props: { clearable: true, placeholder: '全部状态' },
    },
  ]);

  onMounted(load);

  return {
    loading,
    syncing,
    list,
    pagination,
    searchForm,
    searchProps,
    dialogVisible,
    editing,
    childTypesVisible,
    editingChildTypes,
    load,
    onSearch,
    openEdit,
    openChildTypes,
    syncSystemComponents,
    statusActions,
    handleDelete,
  };
};
