import { ElHeader } from 'element-plus';
import { defineComponent } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ThemesPopover } from '@free-code/ui';

export default defineComponent({
  setup() {
    return () => (
      <ElHeader class={css(cs.flex, cs.ai_c, cs.fd_rr)}>
        <ThemesPopover />
      </ElHeader>
    );
  },
});
