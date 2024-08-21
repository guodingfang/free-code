import { defineComponent, ref, toRaw } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@/utils/style';
import { useEditorStore } from '@/store/modules/editor';
import { CodeEditor, PrimaryButton } from '@/components';

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const codeValue = ref(JSON.stringify(toRaw(editorStore.$state), null, 2));

    const handleSave = () => {};

    return () => {
      return (
        <div class={css(cs.hei_100, cs.flex, cs.fd_c)}>
          <CodeEditor value={codeValue.value} />
          <PrimaryButton class={css(cs.ma_x1)} onClick={handleSave}>
            保存
          </PrimaryButton>
        </div>
      );
    };
  },
});
