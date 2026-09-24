import { defineComponent, defineAsyncComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ElMessage } from 'element-plus';
import { useRoute } from 'vue-router';
import { usePageStore, useDataStore, useUserStore } from '@free-code/store';
import type { PageSchema } from '@free-code/types';
import { savePageSchemaApi } from '@/api';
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
      // JSON.parse 与接口调用分开 try：今天两者共用一个 catch，解析失败和请求失败都会显示
      // 「JSON 格式错误」（请求失败的提示是错的）。拆开后请求失败走 catch 里的传输层提示。
      // 编辑器里的 JSON 是人工输入，运行时无从校验 —— 这里按 `PageSchema` 断言，
      // 与改前把 `any` 直接递给保存接口等价（改前 `JSON.parse` 推出来就是 `any`）。
      let data: PageSchema;
      try {
        data = JSON.parse(codeValue.value);
      } catch {
        ElMessage.warning('JSON 格式错误，无法保存');
        return;
      }
      if (!pageId) {
        ElMessage.warning('演示模式不保存（无 pageId）');
        return;
      }
      try {
        const meta = await savePageSchemaApi({ pageId, schema: data, operator: userStore.name });
        if (meta) ElMessage.success('已保存');
        // 兜底文案：后端原文要靠 preset-interceptors 的失败判定修好后由 errorMessageResponseInterceptor 弹出
        else ElMessage.error('保存失败');
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示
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
