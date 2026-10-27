import { defineComponent, KeepAlive } from 'vue';
import { RouterView } from 'vue-router';
import { ElConfigProvider } from 'element-plus';
import localeZH from 'element-plus/es/locale/lang/zh-cn';

export default defineComponent({
  setup() {
    return () => (
      // 与 editor 同一份中文语言包：日期选择器、分页、空状态等 Element Plus 内置文案才不会是英文
      <ElConfigProvider locale={localeZH}>
        <RouterView
          v-slots={{
            default: ({ Component }: { Component: any }) =>
              Component ? (
                <KeepAlive>
                  <Component />
                </KeepAlive>
              ) : null,
          }}
        />
      </ElConfigProvider>
    );
  },
});
