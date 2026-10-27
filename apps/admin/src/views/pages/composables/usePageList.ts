import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ModuleItem, PageMeta, PageStatus } from '@free-code/types';
import { useUserStore } from '@free-code/store';
import type { FormSchemaItem } from '@free-code/ui';
import {
  copyPageApi,
  getModuleListApi,
  getPageListApi,
  offlinePageApi,
  publishPageApi,
  saveAsTemplateApi,
  softDeletePageApi,
} from '@/api';
import { openEditor, openPreview } from '@/utils/open';
import { STATUS_OPTIONS } from '../constants';
import type { PageRowActions } from '../types';

/** 页面管理：列表分页、搜索、模块选项与行操作 */
export const usePageList = () => {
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
      options: STATUS_OPTIONS,
      props: {
        clearable: true,
        placeholder: '全部状态',
      },
      change: onSearch,
    },
  ]);

  const edits: PageRowActions = {
    edit: (row) => openEditor(row.id),
    preview: (row) => openPreview(row.id),
    openDetail: (row) => {
      detailPage.value = row;
      detailVisible.value = true;
    },
    copy: async (row) => {
      try {
        const copied = await copyPageApi(row.id, userStore.name);
        ElMessage.success(`已复制为「${copied.name}」`);
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    },
    publish: async (row) => {
      try {
        const published = await publishPageApi(row.id, userStore.name);
        ElMessage.success('发布成功，版本 v' + published.version);
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    },
    offline: async (row) => {
      try {
        await offlinePageApi(row.id, userStore.name);
        ElMessage.success('已下线');
        load();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    },
    remove: async (row) => {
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
    },
    saveAsTemplate: async (row) => {
      try {
        const template = await saveAsTemplateApi(row.id, userStore.name);
        ElMessage.success(`已另存为模板「${template.name}」`);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      }
    },
    openVersions: (row) => {
      versionDialogPageId.value = row.id;
      versionDialogVisible.value = true;
    },
  };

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

  return {
    loading,
    list,
    modules,
    newDialogVisible,
    versionDialogVisible,
    versionDialogPageId,
    detailVisible,
    detailPage,
    pagination,
    searchForm,
    searchProps,
    load,
    onSearch,
    actions: edits,
  };
};
