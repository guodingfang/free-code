import { defineComponent } from 'vue';
import { RouterView } from 'vue-router';
import Header from './components/Header';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    return () => (
      <div>
        {/* Header 自身已带高度/背景；不要再从外部传 class —— 多根组件收不到透传属性，
            只会在控制台留下 Extraneous non-props attributes 警告 */}
        <Header />
        <div
          class={css({
            height: 'calc(100vh - 64px)',
          })}
        >
          <RouterView
            class={css(cs.hei_100)}
            v-slots={{
              default: ({ Component }: { Component: any }) => (Component ? <Component /> : null),
            }}
          />
        </div>
      </div>
    );
  },
});
