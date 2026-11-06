import { computed, onMounted, ref, toRaw } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { openWithTicket } from '@free-code/utils/authTicket';
import { PAGE_ENV_LABELS, PAGE_ENVS, resolvePreviewEnvs } from '@free-code/types';
import type { PageEnv, PageVersionRecord, PreviewEnv } from '@free-code/types';
import { usePageStore, useUserStore } from '@free-code/store';
import { getPageVersionsApi, publishPageApi, savePageSchemaApi } from '@/api';

/** 预览跳转 renderer（管理端同源路径经 vite proxy；独立启动走环境变量配置的绝对地址） */
const rendererBase = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

/** 发布弹窗展示的「环境 → 当前版本」，由 versions[].envs 反推 */
export interface PublishEnvPointer {
  env: PageEnv;
  version: number;
}

/**
 * 顶栏的页面级动作：保存 / 发布 / 预览。
 * pageId 在调用时的 setup 期求值一次，是无响应性的普通常量。
 */
export const usePageActions = () => {
  const pageStore = usePageStore();
  const userStore = useUserStore();
  const route = useRoute();
  const pageId = (route.query.pageId as string) || '';

  const saving = ref(false);
  const publishing = ref(false);
  /** 发布弹窗：发布 = 生成新版本并把**一个**环境指针指过去，必须先选目标环境 */
  const publishDialogVisible = ref(false);

  const versions = ref<PageVersionRecord[]>([]);

  /** 可预览环境：开发环境始终可用，其余看版本记录里是否有环境指针 */
  const previewEnvs = computed<PreviewEnv[]>(() =>
    resolvePreviewEnvs(versions.value.flatMap((version) => version.envs)),
  );

  /** 环境指针只能从 versions[].envs 反推，不能拿「最新版本」代替某个环境的版本 */
  const envPointers = computed<PublishEnvPointer[]>(() =>
    PAGE_ENVS.flatMap((env) => {
      const record = versions.value.find((version) => version.envs.includes(env));
      return record ? [{ env, version: record.version }] : [];
    }),
  );

  /** 工作副本版本号（弹窗里的「下一版」提示用）；没发布过就是 null */
  const latestVersion = computed<number | null>(() =>
    versions.value.reduce<number | null>(
      (max, version) => (max === null || version.version > max ? version.version : max),
      null,
    ),
  );

  /**
   * 版本记录取不到时保留上一次结果：宁可少给选项，也不打开一个没部署过的环境。
   * 首次加载失败时 versions 为空，预览只留开发环境、发布弹窗显示「未部署」。
   */
  const loadVersions = async () => {
    if (!pageId) return;
    try {
      versions.value = await getPageVersionsApi(pageId);
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示
    }
  };

  onMounted(() => {
    void loadVersions();
  });

  /** 保存：序列化画布真值写回工作副本 */
  const handleSave = async () => {
    if (!pageId || saving.value) return;
    saving.value = true;
    try {
      const schema = JSON.parse(JSON.stringify(toRaw(pageStore.$state)));
      // moduleName 来自 modules/detail 的只读展示字段，不写回页面 JSON：
      // 落库只会有模块改名后留下的旧名字。
      delete schema.moduleName;
      const meta = await savePageSchemaApi({ pageId, schema });
      if (meta) ElMessage.success('已保存');
      // 后端原文要靠 preset-interceptors 的失败判定修好后由 errorMessageResponseInterceptor 弹出，
      // 这里只是兜底文案
      else ElMessage.error('保存失败');
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示
    } finally {
      saving.value = false;
    }
  };

  /** 打开发布弹窗：目标环境在弹窗里选，打开时刷新一次指针（别处可能刚发过） */
  const openPublishDialog = () => {
    if (!pageId || publishing.value) return;
    publishDialogVisible.value = true;
    void loadVersions();
  };

  /** 发布：版本 +1 + 快照，只挪目标环境指针，其它环境不动 */
  const handlePublish = async (env: PageEnv) => {
    if (!pageId || publishing.value) return;
    publishing.value = true;
    try {
      const published = await publishPageApi(pageId, env);
      const envLabel = PAGE_ENV_LABELS[env];
      ElMessage.success(
        published.version === null ? `已发布到${envLabel}环境` : `已发布 v${published.version} 到${envLabel}环境`,
      );
      publishDialogVisible.value = false;
      // 新指针可能解锁该环境的预览菜单
      await loadVersions();
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试
    } finally {
      publishing.value = false;
    }
  };

  /**
   * 预览：带票据打开 renderer。`env=dev` 是当前工作副本（没发布也能看），
   * 其余环境走发布快照，只有被版本指针指向时才在菜单里可选。
   * editor 此刻自己已持 token，具备申领资格，所以直接用自己的 store 申领、不绕 admin；
   * 申领失败会降级为不带票据打开（dev 需要登录态，其余环境按匿名读）。
   */
  const handlePreview = (env: PreviewEnv = 'dev') => {
    if (!pageId) return;
    const envQuery = env === 'prod' ? '' : `&env=${env}`;
    void openWithTicket(`${rendererBase}/renderer?pageId=${pageId}${envQuery}`, () =>
      userStore.requestTicket('renderer'),
    );
  };

  return {
    pageId,
    saving,
    publishing,
    publishDialogVisible,
    previewEnvs,
    envPointers,
    latestVersion,
    handleSave,
    openPublishDialog,
    handlePublish,
    handlePreview,
  };
};
