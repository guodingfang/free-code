import { ElHeader } from 'element-plus';
import { defineComponent, ref } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ThemesPopover } from '@free-code/ui/src/Themes';
import ModuleSelect from './ModuleSelect';

export default defineComponent({
  setup() {
    const currentModule = ref('dashboard');

    return () => (
      <ElHeader class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
        <ModuleSelect v-model={currentModule.value} />
        <ThemesPopover />
      </ElHeader>
    );
  },
});
