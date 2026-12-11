import { onActivated, onDeactivated, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { PageEnv, PageMeta, PageStatus } from '@free-code/types';
import { PAGE_ENV_LABELS } from '@free-code/types';
import { describePublishVersion } from '@free-code/utils';
import { getPageListApi, publishPageApi, softDeletePageApi } from '@/api';
import { useListQuery } from '@/components/list';
import { useModuleOptions } from '@/composables/useModuleOptions';
import { confirmAndRemove } from '@/utils/confirm';
import { openEditor } from '@/utils/open';
import { rememberPageMeta } from '../pageMetaCache';
import type { PageEnvPointerRow } from '../envPointers';

/** 页面管理：列表分页、搜索、模块选项；行内是「编辑 / 详情 / 发布」，考题登记与删除收进「更多」 */
export const usePageList = () => {
  const router = useRouter();

  const pageQuery = useListQuery<PageMeta, { keyword: string; status: PageStatus | ''; moduleId: string }>({
    fetcher: (params) => getPageListApi(params),
    // moduleId 是后端 PageListDTO 的模块维度；空串 = 全部模块
    initialQuery: () => ({ keyword: '', status: '', moduleId: '' }),
  });

  const { modules, options: moduleOptions } = useModuleOptions();

  const newDialogVisible = ref(false);

  // 发布弹窗：环境指针直接来自列表行的 envs，不再逐页查版本记录
  const publishDialogVisible = ref(false);
  const publishTarget = ref<PageMeta | null>(null);
  const publishPointers = ref<PageEnvPointerRow[]>([]);
  const publishing = ref(false);

  /**
   * 打开编辑器会切到另一个应用（新标签页）：长列表里点错行代价不小，先确认一次。
   * 必须在 `callback` 里同步开窗 —— await 之后浏览器会当成非用户手势，把新标签页拦掉。
   */
  const openEdit = (row: PageMeta) => {
    void ElMessageBox.confirm(`是否打开编辑器编辑页面「${row.name}」？页面会在编辑器中以新标签页打开。`, '打开编辑器', {
      type: 'warning',
      confirmButtonText: '打开编辑器',
      cancelButtonText: '取消',
      callback: (action: string) => {
        if (action === 'confirm') openEditor(row.id);
      },
    }).catch(() => {
      /* 取消 / 关闭不是错误 */
    });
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

  const publish = async (env: PageEnv, version: string) => {
    const target = publishTarget.value;
    if (!target) return;
    publishing.value = true;
    try {
      const published = await publishPageApi(String(target.id), env, version);
      const notice = describePublishVersion(version, published.version, PAGE_ENV_LABELS[env]);
      if (notice.mismatch) ElMessage.warning(notice.text);
      else ElMessage.success(notice.text);
      publishDialogVisible.value = false;
      await pageQuery.load();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试 */
    } finally {
      publishing.value = false;
    }
  };

  const remove = async (row: PageMeta) =>
    confirmAndRemove({
      message: `确定删除页面「${row.name}」吗？删除后可在回收站恢复。`,
      remove: () => softDeletePageApi(row.id),
      successMessage: '已移入回收站',
      onSuccess: pageQuery.load,
    });

  // 列表页被 keep-alive 缓存时 onMounted 不会再跑：从详情页返回后要重拉，否则删除 / 发布过的行还是旧状态。
  // 首次挂载时 activated 也会触发，用标记跳过，避免和 onMounted 各发一次请求。
  let activatedOnce = false;
  onActivated(() => {
    if (!activatedOnce) {
      activatedOnce = true;
      return;
    }
    pageQuery.load();
  });

  // 从 editor 切回时按当前 query 重拉；用 visibilitychange 而非 focus，后者点窗口也会触发导致双请求。
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') pageQuery.load();
  };
  // keep-alive 下组件不会卸载：停在别的页面时它仍在监听，切回来就等于替看不见的列表白拉一次。
  // 按 activated / deactivated 挂摘（首次挂载两者都会触发，重复注册同一函数是空操作）。
  const startWatchingVisibility = () => document.addEventListener('visibilitychange', onVisibilityChange);
  const stopWatchingVisibility = () => document.removeEventListener('visibilitychange', onVisibilityChange);
  onMounted(startWatchingVisibility);
  onActivated(startWatchingVisibility);
  onDeactivated(stopWatchingVisibility);
  onUnmounted(stopWatchingVisibility);

  return {
    moduleOptions,
    ...pageQuery,
    modules,
    newDialogVisible,
    publishDialogVisible,
    publishTarget,
    publishPointers,
    publishing,
    openEdit,
    openDetail,
    openPublish,
    publish,
    remove,
  };
};
