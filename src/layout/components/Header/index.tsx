import { ElButton, ElHeader } from 'element-plus';
import { defineComponent } from 'vue';
import { useDark, useToggle } from '@vueuse/core';

export default defineComponent({
  setup() {
    const isDark = useDark();
    const toggleDark = useToggle(isDark);
    return () => (
      <ElHeader>
        <ElButton type="success" onClick={() => toggleDark()}>
          主题
        </ElButton>
      </ElHeader>
    );
  },
});
