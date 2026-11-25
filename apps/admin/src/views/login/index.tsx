import { defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElForm, ElFormItem, ElInput, ElMessage } from 'element-plus';
import User from '~icons/lucide/user';
import Lock from '~icons/lucide/lock';
import { useUserStore } from '@free-code/store';
import { Button } from '@free-code/ui';
import { usePermissionStoreHook } from '@/store/modules/permission';
import { markUserInfoFetched } from '@/utils/auth';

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
        markUserInfoFetched();
        // 登录后按最新 permissions 重建菜单（静态路由 + 菜单管理记录）
        await usePermissionStoreHook().refreshMenus();
        const redirect = (route.query.redirect as string) || '/admin/dashboard';
        router.push(redirect);
      } catch (error: any) {
        ElMessage.error(error.message || '登录失败');
      } finally {
        loading.value = false;
      }
    };

    // 登录页保持独立的深色背板（不跟随主题），但辉光取主题色 token：
    // 用户在设置里换主色后，这里的光晕会跟着变，不会永远是那层蓝。
    return () => (
      <div class="relative flex h-screen items-center justify-center overflow-hidden [background:linear-gradient(160deg,#0a1626_0%,#10263c_55%,#0b1a2b_100%)]">
        <div
          class="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(900px 500px at 18% -10%, color-mix(in srgb, var(--primary-color) 30%, transparent), transparent 60%), radial-gradient(700px 420px at 100% 105%, color-mix(in srgb, var(--primary-color) 14%, transparent), transparent 55%)',
          }}
        />
        <div class="relative w-95 rounded-2xl border border-border-light bg-background-white px-8 pt-9 pb-6 shadow-token-lg">
          {/* logo 自带深色描边，垫一层固定白底，深色主题下也不会糊掉 */}
          <div class="mb-6 flex flex-col items-center">
            <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-token-sm">
              <img src="/logo.svg" alt="智能组件库平台" class="h-7 w-7" />
            </div>
            <div class="mt-4 text-[20px] font-semibold leading-none text-foreground-emphasis">智能组件库平台</div>
            <div class="mt-2 text-xs text-foreground-secondary">低代码页面搭建与发布</div>
          </div>
          <ElForm labelPosition="top" size="large">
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
            <Button type="primary" size="large" loading={loading.value} onClick={handleLogin} class="mt-2 w-full">
              登 录
            </Button>
          </ElForm>
          <div class="mt-5 rounded-lg bg-background-subtle px-3 py-2 text-center text-[12px] leading-[1.7] text-foreground-secondary">
            演示账号：admin / admin123
            {/* <br /> */}
            {/* 普通账号：user / user123 */}
          </div>
        </div>
      </div>
    );
  },
});
