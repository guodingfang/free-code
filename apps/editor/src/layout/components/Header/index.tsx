import { ElHeader, ElButton } from 'element-plus';
import { defineComponent } from 'vue';
import { useDark, useToggle } from '@vueuse/core';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    const isDark = useDark();
    const toggleDark = useToggle(isDark);
    return () => (
      <ElHeader class={css(cs.flex, cs.ai_c, cs.fd_rr)}>
        <ElButton type="success" onClick={() => toggleDark()}>
          主题
        </ElButton>
      </ElHeader>
    );
  },
});
