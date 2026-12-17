import { defineComponent, Transition, KeepAlive } from 'vue';
import { RouterView } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import localeZH from 'element-plus/es/locale/lang/zh-cn';

export default defineComponent({
  setup() {
    return () => (
      // 画布浮动条是 10030（要压过页面滚动条 10000），弹层得从它之上开始，否则弹框会穿模
      <ElConfigProvider locale={localeZH} zIndex={10100}>
        <RouterView
          v-slots={{
            default: ({ Component }: { Component: any }) =>
              Component ? (
                <Transition mode="out-in">
                  <div>
                    <KeepAlive>
                      <Component />
                    </KeepAlive>
                  </div>
                </Transition>
              ) : null,
          }}
        />
      </ElConfigProvider>
    );
  },
});
