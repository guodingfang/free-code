import { defineComponent } from 'vue';
import { RouterView } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import { css } from '@emotion/css';
import AdminLayout from './layout';

export default defineComponent({
  setup() {
    return () => (
      <ElConfigProvider>
        <AdminLayout>
          <RouterView />
        </AdminLayout>
      </ElConfigProvider>
    );
  },
});
