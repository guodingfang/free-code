import { defineComponent } from 'vue';
import { RouterView } from 'vue-router';
import Header from './components/Header';

export default defineComponent({
  setup() {
    return () => (
      <div>
        {/* Header 自身已带高度/背景；不要再从外部传 class —— 多根组件收不到透传属性，
            只会在控制台留下 Extraneous non-props attributes 警告 */}
        <Header />
        <div class="h-[calc(100vh_-_64px)]">
          <RouterView
            class="h-full"
            v-slots={{
              default: ({ Component }: { Component: any }) => (Component ? <Component /> : null),
            }}
          />
        </div>
      </div>
    );
  },
});
