import { defineComponent } from 'vue';
import { emptyCss, emptyIconCss, emptyTextCss } from '../../styles';

/**
 * 空数据占位：vxe 默认只渲染一行「暂无数据」文本，
 * 空表看起来像渲染失败；这里补一个中性线框图标，把空白变成刻意的留白。
 */
export default defineComponent({
  name: 'GridEmptyIndicator',
  props: {
    text: { type: String, default: '暂无数据' },
  },
  setup(props) {
    return () => (
      <div class={emptyCss}>
        <svg
          class={emptyIconCss}
          viewBox="0 0 24 24"
          width="28"
          height="28"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M22 12h-6l-2 3h-4l-2-3H2" />
          <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
        <span class={emptyTextCss}>{props.text}</span>
      </div>
    );
  },
});
