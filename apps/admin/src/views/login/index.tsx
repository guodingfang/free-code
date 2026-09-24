import { defineComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElForm, ElFormItem, ElInput, ElButton, ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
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

    return () => (
      <div
        class={css({
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #1f3a5f 0%, #2d6a8f 100%)',
        })}
      >
        <div
          class={css({
            width: '380px',
            padding: '36px 32px 24px',
            background: '#fff',
            borderRadius: '8px',
            boxShadow: '0 8px 32px rgba(0,0,0,.2)',
          })}
        >
          <div
            class={css({
              fontSize: '20px',
              fontWeight: 600,
              textAlign: 'center',
              marginBottom: '28px',
              color: '#1f3a5f',
            })}
          >
            智能组件库平台
          </div>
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
            <ElButton
              type="primary"
              loading={loading.value}
              onClick={handleLogin}
              style={{ width: '100%', marginTop: '8px' }}
            >
              登 录
            </ElButton>
          </ElForm>
          <div
            class={css({ marginTop: '20px', fontSize: '12px', color: '#999', textAlign: 'center', lineHeight: 1.8 })}
          >
            演示账号：admin / admin123
            <br />
            普通账号：user / user123
          </div>
        </div>
      </div>
    );
  },
});
