import { onMounted, ref, toRaw } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { openWithTicket } from '@free-code/utils/authTicket';
import { resolvePreviewEnvs } from '@free-code/types';
import type { PreviewEnv } from '@free-code/types';
import { usePageStore, useUserStore } from '@free-code/store';
import { getPageVersionsApi, publishPageApi, savePageSchemaApi } from '@/api';

/** 预览跳转 renderer（管理端同源路径经 vite proxy；独立启动走环境变量配置的绝对地址） */
const rendererBase = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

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
  /** 可预览环境：开发环境始终可用，其余看版本记录里是否有环境指针 */
  const previewEnvs = ref<PreviewEnv[]>(['dev']);

  /**
   * 未发布的页面没有任何环境指针，此时只留开发环境。
   * 版本记录取不到也按「只有开发」处理：宁可少给选项，也不打开一个没部署过的环境。
   */
  const loadPreviewEnvs = async () => {
    if (!pageId) return;
    try {
      const versions = await getPageVersionsApi(pageId);
      previewEnvs.value = resolvePreviewEnvs(versions.flatMap((version) => version.envs));
    } catch {
      previewEnvs.value = ['dev'];
    }
  };

  onMounted(() => {
    void loadPreviewEnvs();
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
      const meta = await savePageSchemaApi({ pageId, schema, operator: userStore.name });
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

  /** 发布：版本 +1 + 快照（会生成对外版本，先确认再发） */
  const handlePublish = async () => {
    if (!pageId || publishing.value) return;
    try {
      await ElMessageBox.confirm('发布后将生成新版本快照，访客会看到当前画布内容。确定发布吗？', '发布页面', {
        confirmButtonText: '发布',
        cancelButtonText: '取消',
        type: 'warning',
      });
    } catch {
      return; // 用户取消
    }
    publishing.value = true;
    try {
      const published = await publishPageApi(pageId);
      ElMessage.success(published.version === null ? '已发布' : `已发布 v${published.version}`);
      // 发布默认落生产环境指针，预览选项要随即放开
      void loadPreviewEnvs();
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示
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

  return { pageId, saving, publishing, previewEnvs, handleSave, handlePublish, handlePreview };
};
