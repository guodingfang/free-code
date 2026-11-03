import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ComponentAsset, ComponentStatus, ModuleItem } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { deleteComponentApi, getComponentListApi, getModuleListApi, updateComponentStatusApi } from '@/api';
import { customStatusOptions } from '../tableColumns';

/** 自定义组件页签：分页列表、模块名映射、状态流转与删除 */
export const useCustomComponents = () => {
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

  /** 后端只有启用 / 停用两态：直接给出切换到相反状态的动作；key 供视图层映射图标 */
  const statusActions = (row: ComponentAsset) => {
    const items: {
      key: 'enable' | 'disable';
      label: string;
      type: 'primary' | 'warning';
      action: () => void;
    }[] = [];
    if (row.status === 'enabled') {
      items.push({
        key: 'disable',
        label: '停用',
        type: 'warning',
        action: () => onStatus(row, 'disabled', `停用「${row.name}」？停用后编辑器不再可拖入使用。`),
      });
    } else {
      items.push({
        key: 'enable',
        label: '启用',
        type: 'primary',
        action: () => onStatus(row, 'enabled', `启用「${row.name}」？启用后编辑器可拖入使用。`),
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

  // 模块选项来自异步加载的 modules，必须用 computed，否则 setup 时拿到的是空数组
  const searchProps = computed<FormSchemaItem[]>(() => [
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
      options: modules.value.map((module) => ({ label: module.name, value: module.id })),
      props: { clearable: true, filterable: true, placeholder: '全部' },
      change: onSearch,
    },
    {
      label: '状态',
      value: 'status',
      default: searchForm.status,
      type: 'select',
      width: '130px',
      options: customStatusOptions,
      props: { clearable: true, placeholder: '全部状态' },
      change: onSearch,
    },
  ]);

  onMounted(async () => {
    load();
    try {
      const response = await getModuleListApi({ page: 1, pageSize: 100 });
      modules.value = response.list;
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
    openEdit,
    statusActions,
    handleDelete,
  };
};
