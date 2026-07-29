import { defineComponent, Transition, KeepAlive } from 'vue';
import { RouterView } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import localeZH from 'element-plus/es/locale/lang/zh-cn';

export default defineComponent({
  setup() {
    return () => (
      <ElConfigProvider locale={localeZH}>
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
