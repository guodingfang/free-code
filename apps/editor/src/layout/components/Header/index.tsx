import { ElHeader, ElButton, ElSpace, ElMessage } from 'element-plus';
import { defineComponent, ref, toRaw } from 'vue';
import { useRoute } from 'vue-router';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { openWithTicket } from '@free-code/utils/authTicket';
import { ThemesPopover } from '@free-code/ui/src/Themes';
import { usePageStore, useUserStore } from '@free-code/store';
import { publishPageApi, savePageSchemaApi } from '@/api';
import ModuleSelect from './ModuleSelect';

/** 预览跳转 renderer（管理端同源路径经 vite proxy；独立启动走环境变量配置的绝对地址） */
const rendererBase = (import.meta.env.VITE_RENDERER_URL as string) || 'http://localhost:9540';

export default defineComponent({
  setup() {
    const currentModule = ref('dashboard');
    const pageStore = usePageStore();
    const userStore = useUserStore();
    const route = useRoute();
    const pageId = (route.query.pageId as string) || '';

    /** 保存：序列化画布真值写回工作副本（mock server） */
    const handleSave = async () => {
      if (!pageId) return;
      const schema = JSON.parse(JSON.stringify(toRaw(pageStore.$state)));
      try {
        const meta = await savePageSchemaApi({ pageId, schema, operator: userStore.name });
        if (meta) ElMessage.success('已保存');
        // 后端原文要靠 preset-interceptors 的失败判定修好后由 errorMessageResponseInterceptor 弹出，
        // 这里只是兜底文案（今天也是 `response.message || '保存失败'`）
        else ElMessage.error('保存失败');
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    };

    /** 发布：版本 +1 + 快照 */
    const handlePublish = async () => {
      if (!pageId) return;
      try {
        const meta = await publishPageApi(pageId, userStore.name);
        if (meta) ElMessage.success(`已发布 v${meta.version}`);
        else ElMessage.error('发布失败');
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
      }
    };

    /**
     * 预览：带票据打开 renderer（F-1 §2.2）。
     * editor 此刻自己已持 token，具备申领资格，所以直接用自己的 store 申领、不绕 admin；
     * 申领失败会降级为不带票据打开（渲染器两条轨道都能跑）。
     * 注意 `pageId` 是本组件 setup 期求值的**普通常量**（见上方 `:20`），没有 `.value`。
     */
    const handlePreview = () => {
      if (!pageId) return;
      void openWithTicket(`${rendererBase}/renderer?pageId=${pageId}`, () => userStore.requestTicket('renderer'));
    };

    return () => (
      <ElHeader class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
        <ModuleSelect v-model={currentModule.value} />
        <div class={css(cs.flex, cs.ai_c, cs.rg_x2)}>
          {pageId ? (
            <ElSpace>
              <ElButton size="small" onClick={handlePreview}>
                预览
              </ElButton>
              <ElButton size="small" onClick={handleSave}>
                保存
              </ElButton>
              <ElButton size="small" type="primary" onClick={handlePublish}>
                发布
              </ElButton>
            </ElSpace>
          ) : null}
          <ThemesPopover />
        </div>
      </ElHeader>
    );
  },
});
