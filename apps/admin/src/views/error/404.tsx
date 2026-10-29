import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElResult } from 'element-plus';
import { Button } from '@free-code/ui';

export default defineComponent({
  name: 'NotFound',
  setup() {
    const router = useRouter();
    return () => (
      <div class="py-20">
        <ElResult title="404" sub-title="抱歉，你访问的页面不存在" icon="error">
          <Button type="primary" onClick={() => router.push('/admin/pages')}>
            返回首页
          </Button>
        </ElResult>
      </div>
    );
  },
});
