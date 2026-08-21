import { defineComponent, defineAsyncComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import { PrimaryButton } from '@free-code/ui/src/Button';
import { pageData } from '@free-code/mock';

const CodeEditor = defineAsyncComponent(() => import('@free-code/ui/src/CodeEditor').then((m) => m.CodeEditor));

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const codeValue = ref(JSON.stringify(toRaw(pageStore.$state), null, 2));

    const handleSave = () => {
      try {
        const data = JSON.parse(codeValue.value);
        Object.assign(pageData, data);
      } catch {
        // JSON parse error
      }
    };

    const handleRefresh = () => {
      codeValue.value = JSON.stringify(toRaw(pageStore.$state), null, 2);
    };

    return () => {
      return (
        <div class={css(cs.hei_100, cs.flex, cs.fd_c)}>
          <div class={css(cs.flex, cs.rg_x2, cs.pa_x2, cs.pt_x0)}>
            <PrimaryButton size="small" onClick={handleRefresh}>
              刷新
            </PrimaryButton>
            <PrimaryButton size="small" onClick={handleSave}>
              保存
            </PrimaryButton>
          </div>
          <CodeEditor modelValue={codeValue.value} />
        </div>
      );
    };
  },
});
