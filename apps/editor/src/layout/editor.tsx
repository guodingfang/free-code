import { defineComponent } from 'vue';
import { RouterView } from 'vue-router';
import Header from './components/Header';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  setup() {
    return () => (
      <div>
        <Header
          class={css(cs.bbw_pt1, {
            height: '64px',
            borderColor: 'var(--el-border-color-light)',
          })}
        />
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
