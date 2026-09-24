import { defineComponent, defineAsyncComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ElMessage } from 'element-plus';
import { useRoute } from 'vue-router';
import { usePageStore, useDataStore, useUserStore } from '@free-code/store';
import * as pageApi from '@/api/page';
import { PrimaryButton } from '@free-code/ui';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const userStore = useUserStore();
    const route = useRoute();
    const pageId = (route.query.pageId as string) || '';
    const codeValue = ref(JSON.stringify(toRaw(pageStore.$state), null, 2));

    const handleSave = async () => {
      try {
        const data = JSON.parse(codeValue.value);
        if (!pageId) {
          ElMessage.warning('演示模式不保存（无 pageId）');
          return;
        }
        const response = await pageApi.savePageSchema({ pageId, schema: data, operator: userStore.name });
        if (response.code === 0) ElMessage.success('已保存');
        else ElMessage.error(response.message || '保存失败');
      } catch {
        ElMessage.warning('JSON 格式错误，无法保存');
      }
    };

    const handleRefresh = () => {
      try {
        // 把代码编辑器里当前编辑的 JSON 应用到页面 store → 画布（页面展示）随之更新。
        // JSON.parse 天然生成全新引用，setPageData 赋值必然触发响应式重渲染。
        const data = JSON.parse(codeValue.value);
        pageStore.setPageData(data);
        // setPageData 内的 syncApis → ensureLoaded 对已存在状态幂等跳过（data.ts:81），
        // 需强制 reload 自动加载的数据源，图表/表格等数据型组件才会显示最新数据
        const dataStore = useDataStore();
        Object.values(data.apis || {}).forEach((definition: any) => {
          if (definition.autoLoad) dataStore.reload(definition.id);
        });
        ElMessage.success('已应用页面数据');
      } catch {
        ElMessage.warning('JSON 格式错误，无法应用');
      }
    };

    return () => {
      return (
        <div class={css(cs.hei_100, cs.flex, cs.fd_c)}>
          <div class={css(cs.flex, cs.rg_x2, cs.pa_x2, cs.pt_x0, cs.gap_x2)}>
            <PrimaryButton type="primary" size="small" onClick={handleRefresh}>
              刷新
            </PrimaryButton>
            <PrimaryButton type="primary" size="small" onClick={handleSave}>
              保存
            </PrimaryButton>
          </div>
          <CodeEditor modelValue={codeValue.value} />
        </div>
      );
    };
  },
});
