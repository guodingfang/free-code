import { onActivated, onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { ModuleItem, PageEnv, PageMeta, PageStatus } from '@free-code/types';
import { PAGE_ENV_LABELS } from '@free-code/types';
import type { FormSchemaItem } from '@free-code/ui';
import { getModuleListApi, getPageListApi, publishPageApi, softDeletePageApi } from '@/api';
import { rememberPageMeta } from '../pageMetaCache';
import type { PageEnvPointerRow } from '../envPointers';
import { STATUS_OPTIONS } from '../constants';

/** 页面管理：列表分页、搜索、模块选项；行内保留「配置 / 发布 / 删除」，其余操作进详情页 */
export const usePageList = () => {
  const router = useRouter();

  const loading = ref(false);
  const list = ref<PageMeta[]>([]);
  const modules = ref<ModuleItem[]>([]);

  // 新建页面弹窗（页面详情已独立成路由，不再需要详情 / 版本弹窗）
  const newDialogVisible = ref(false);

  // 发布弹窗：环境指针直接来自列表行的 envs，不再逐页查版本记录
  const publishDialogVisible = ref(false);
  const publishTarget = ref<PageMeta | null>(null);
  const publishPointers = ref<PageEnvPointerRow[]>([]);
  const publishing = ref(false);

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

  /** 详情页没有按 id 查元信息的接口，跳转前先把列表行缓存过去 */
  const openDetail = (row: PageMeta) => {
    rememberPageMeta(row);
    router.push(`/admin/pages/${row.id}`);
  };

  /** 打开发布弹窗：环境指针取列表行的 envs（单页操作返回 null 时按未部署展示） */
  const openPublish = (row: PageMeta) => {
    publishPointers.value = row.envs ?? [];
    publishTarget.value = row;
    publishDialogVisible.value = true;
  };

  const publish = async (env: PageEnv) => {
    const target = publishTarget.value;
    if (!target) return;
    publishing.value = true;
    try {
      const published = await publishPageApi(String(target.id), env);
      const envLabel = PAGE_ENV_LABELS[env];
      ElMessage.success(
        published.version === null
          ? `发布成功，已部署到「${envLabel}」环境`
          : `发布成功，v${published.version} 已部署到「${envLabel}」环境`,
      );
      publishDialogVisible.value = false;
      await load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试 */
    } finally {
      publishing.value = false;
    }
  };

  const remove = async (row: PageMeta) => {
    try {
      await ElMessageBox.confirm(`确定删除页面「${row.name}」吗？删除后可在回收站恢复。`, '删除确认', {
        type: 'warning',
      });
    } catch {
      return;
    }
    try {
      await softDeletePageApi(row.id);
    } catch {
      return;
    }
    ElMessage.success('已移入回收站');
    load();
  };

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
    },
  ]);

  onMounted(() => {
    load();
    loadModules();
  });

  // 列表页被 keep-alive 缓存时 onMounted 不会再跑：从详情页返回后要重拉，否则删除 / 发布过的行还是旧状态。
  // 首次挂载时 activated 也会触发，用标记跳过，避免和 onMounted 各发一次请求。
  let activatedOnce = false;
  onActivated(() => {
    if (!activatedOnce) {
      activatedOnce = true;
      return;
    }
    load();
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
    publishDialogVisible,
    publishTarget,
    publishPointers,
    publishing,
    pagination,
    searchForm,
    searchProps,
    load,
    onSearch,
    openDetail,
    openPublish,
    publish,
    remove,
  };
};
