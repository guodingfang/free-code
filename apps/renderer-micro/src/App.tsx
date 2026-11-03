import { defineComponent } from 'vue';
import { RouterView } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import localeZH from 'element-plus/es/locale/lang/zh-cn';

export default defineComponent({
  name: 'MicroApp',
  setup() {
    return () => (
      <ElConfigProvider locale={localeZH}>
        <div style={{ width: '100%', height: '100%' }}>
          <RouterView />
        </div>
      </ElConfigProvider>
    );
  },
});
