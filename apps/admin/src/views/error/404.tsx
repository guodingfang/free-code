import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElResult, ElButton } from 'element-plus';
import { css } from '@emotion/css';

export default defineComponent({
  name: 'NotFound',
  setup() {
    const router = useRouter();
    return () => (
      <div class={css({ padding: '80px 0' })}>
        <ElResult title="404" sub-title="抱歉，你访问的页面不存在" icon="error">
          <ElButton type="primary" onClick={() => router.push('/admin/pages')}>
            返回首页
          </ElButton>
        </ElResult>
      </div>
    );
  },
});
