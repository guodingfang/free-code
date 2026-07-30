import { defineComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import { CodeEditor, PrimaryButton } from '@free-code/ui';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const codeValue = ref(JSON.stringify(toRaw(pageStore.$state), null, 2));

    const handleSave = () => {};

    return () => {
      return (
        <div class={css(cs.hei_100, cs.flex, cs.fd_c)}>
          <CodeEditor modelValue={codeValue.value} />
          <PrimaryButton class={css(cs.ma_x1)} onClick={handleSave}>
            保存
          </PrimaryButton>
        </div>
      );
    };
  },
});
