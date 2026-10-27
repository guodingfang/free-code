import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { ComponentConfigItem } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { getComponentConfigListApi, updateComponentConfigApi } from '@/api';
import { GROUP_OPTIONS } from '../constants';

/** 系统组件页签：列表加载、筛选、启用/禁用与子组件限制弹窗状态 */
export const useSystemComponents = () => {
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

  onMounted(() => load());

  return {
    loading,
    allList,
    searchForm,
    searchProps,
    childTypesVisible,
    editingItem,
    filteredList,
    load,
    handleToggleDisabled,
    openChildTypes,
  };
};
