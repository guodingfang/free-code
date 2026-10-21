import { computed, defineComponent, defineAsyncComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ElMessage } from 'element-plus';
import { usePageStore, useDataStore } from '@free-code/store';
import { PrimaryButton } from '@free-code/ui';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const titleRow = css({ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '32px', padding: '0 12px' });

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    // appliedValue 是「画布当前用的数据」基线，codeValue 是编辑器里的内容；
    // 两者不一致才允许「应用」或「还原」，避免无改动时误点。
    const appliedValue = ref(JSON.stringify(toRaw(pageStore.$state), null, 2));
    const codeValue = ref(appliedValue.value);
    const dirty = computed(() => codeValue.value !== appliedValue.value);

    const handleApply = () => {
      if (!dirty.value) return;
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
        // 应用成功后以当前内容为新基线，「还原」回到这里
        appliedValue.value = codeValue.value;
        ElMessage.success('已应用页面数据');
      } catch {
        ElMessage.warning('JSON 格式错误，无法应用');
      }
    };

    /** 放弃尚未应用的修改，回到上次应用成功的内容 */
    const handleReset = () => {
      if (!dirty.value) return;
      codeValue.value = appliedValue.value;
    };

    return () => {
      return (
        <div class={css(cs.hei_100, cs.flex, cs.fd_c, cs.gap_x2)}>
          <div class={css(titleRow)}>
            <PrimaryButton type="primary" size="small" disabled={!dirty.value} onClick={handleApply}>
              应用
            </PrimaryButton>
            <PrimaryButton size="small" disabled={!dirty.value} onClick={handleReset}>
              还原
            </PrimaryButton>
          </div>
          {/* 必须双向绑定：CodeEditor 改内容只 emit update:modelValue，
              漏掉绑定的话「应用」解析到的仍是初始快照，页面看起来没生效 */}
          <CodeEditor v-model={codeValue.value} />
        </div>
      );
    };
  },
});
