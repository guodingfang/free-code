import { defineComponent } from 'vue';
import { useRouter } from 'vue-router';
import { ElResult } from 'element-plus';
import { Button } from '@free-code/ui';

export default defineComponent({
  name: 'Forbidden',
  setup() {
    const router = useRouter();
    return () => (
      <div class="py-20">
        <ElResult title="403" sub-title="抱歉，你没有权限访问该页面" icon="warning">
          <Button type="primary" onClick={() => router.push('/admin/pages')}>
            返回首页
          </Button>
        </ElResult>
      </div>
    );
  },
});
