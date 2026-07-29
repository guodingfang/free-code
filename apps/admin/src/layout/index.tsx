import { defineComponent } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ElMenu, ElMenuItem, ElSubMenu, ElHeader, ElContainer, ElAside, ElMain } from 'element-plus';
import { Memo, DataAnalysis, Setting } from '@element-plus/icons-vue';
import { css } from '@emotion/css';

export default defineComponent({
  setup(_, { slots }) {
    const router = useRouter();
    const route = useRoute();

    const handleSelect = (index: string) => {
      router.push(index);
    };

    return () => (
      <ElContainer class={css({ height: '100vh' })}>
        <ElAside width="220px">
          <div class={css({ padding: '16px', fontWeight: 'bold', fontSize: '18px', borderBottom: '1px solid var(--el-border-color-light)' })}>
            低代码管理平台
          </div>
          <ElMenu
            defaultActive={route.path}
            onSelect={handleSelect}
            class={css({ borderRight: 'none' })}
          >
            <ElMenuItem index="/admin/pages">
              <Memo />
              <span>页面管理</span>
            </ElMenuItem>
            <ElMenuItem index="/admin/templates">
              <DataAnalysis />
              <span>模板管理</span>
            </ElMenuItem>
            <ElMenuItem index="/admin/settings">
              <Setting />
              <span>系统设置</span>
            </ElMenuItem>
          </ElMenu>
        </ElAside>
        <ElContainer>
          <ElHeader class={css({ borderBottom: '1px solid var(--el-border-color-light)', display: 'flex', alignItems: 'center' })}>
            <span style={{ fontSize: '16px' }}>页面管理</span>
          </ElHeader>
          <ElMain>{slots.default?.()}</ElMain>
        </ElContainer>
      </ElContainer>
    );
  },
});
