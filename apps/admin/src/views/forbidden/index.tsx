import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElResult, ElButton } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent({
  name: 'Forbidden',
  setup() {
    const router = useRouter();
    return () => (
      <div class={css({ padding: '80px 0' })}>
        <ElResult title="403" sub-title="抱歉，你没有权限访问该页面" icon="warning">
          <ElButton type="primary" onClick={() => router.push('/admin/pages')}>
            返回首页
          </ElButton>
        </ElResult>
      </div>
    );
  },
});
