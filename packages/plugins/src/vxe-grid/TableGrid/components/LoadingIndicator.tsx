import { defineComponent } from 'vue';
import { loadingContentCss, loadingRingCss, loadingTextCss } from '../../styles';

/** 自定义加载内容：不依赖 vxe 的图标字体 / i18n */
export default defineComponent({
  name: 'GridLoadingIndicator',
  setup() {
    return () => (
      <div class={loadingContentCss}>
        <span class={loadingRingCss}></span>
        <span class={loadingTextCss}>加载中…</span>
      </div>
    );
  },
});
