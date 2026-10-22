import { defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElForm, ElFormItem, ElInput, ElButton, ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { useUserStore } from '@free-code/store';
import { usePermissionStoreHook } from '@/store/modules/permission';

export default defineComponent({
  name: 'Login',
  setup() {
    const router = useRouter();
    const route = useRoute();
    const userStore = useUserStore();

    const form = ref({ username: 'admin', password: 'admin123' });
    const loading = ref(false);

    const handleLogin = async () => {
      if (!form.value.username || !form.value.password) {
        ElMessage.warning('请输入账号和密码');
        return;
      }
      loading.value = true;
      try {
        await userStore.login(form.value.username, form.value.password);
        // 登录后按最新 permissions 重建静态菜单（wholeMenus/flatteningRoutes）
        usePermissionStoreHook().handleWholeMenus([]);
        const redirect = (route.query.redirect as string) || '/admin/dashboard';
        router.push(redirect);
      } catch (error: any) {
        ElMessage.error(error.message || '登录失败');
      } finally {
        loading.value = false;
      }
    };

    // 登录页保持独立的深色背板（不跟随主题），背板用主题色辉光做出层次
    return () => (
      <div class="relative flex h-screen items-center justify-center overflow-hidden [background:linear-gradient(160deg,#0a1626_0%,#10263c_55%,#0b1a2b_100%)]">
        <div class="pointer-events-none absolute inset-0 [background:radial-gradient(900px_500px_at_18%_-10%,rgb(64_158_255/28%),transparent_60%),radial-gradient(700px_420px_at_100%_105%,rgb(19_194_194/16%),transparent_55%)]" />
        <div class="relative w-95 rounded-xl border border-border-light bg-background-white px-8 pt-8 pb-6 shadow-token-lg">
          <div class="mb-1 text-center text-[20px] font-semibold text-foreground-emphasis">智能组件库平台</div>
          <div class="mb-7 text-center text-xs text-foreground-secondary">低代码页面搭建与发布</div>
          <ElForm labelPosition="top">
            <ElFormItem label="账号">
              <ElInput v-model={form.value.username} placeholder="请输入账号" v-slots={{ prefix: () => <User /> }} />
            </ElFormItem>
            <ElFormItem label="密码">
              <ElInput
                v-model={form.value.password}
                type="password"
                placeholder="请输入密码"
                show-password
                onKeydown={(event: Event | KeyboardEvent) => (event as KeyboardEvent).key === 'Enter' && handleLogin()}
                v-slots={{ prefix: () => <Lock /> }}
              />
            </ElFormItem>
            <ElButton type="primary" loading={loading.value} onClick={handleLogin} class="mt-2 w-full">
              登 录
            </ElButton>
          </ElForm>
          <div class="mt-5 text-center text-[12px] leading-[1.8] text-foreground-secondary">
            演示账号：admin / admin123
            <br />
            普通账号：user / user123
          </div>
        </div>
      </div>
    );
  },
});
