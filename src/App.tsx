import { defineComponent } from 'vue';
import { ElButton, ElAlert } from 'element-plus';
import { useDark, useToggle } from '@vueuse/core';

export default defineComponent({
  setup() {
    const isDark = useDark();
    const toggleDark = useToggle(isDark);
    return () => (
      <>
        <ElButton type="success" onClick={() => toggleDark()}>
          123
        </ElButton>
        <ElAlert title="Success alert" type="success" />
      </>
    );
  },
});
