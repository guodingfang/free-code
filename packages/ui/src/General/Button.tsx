import { defineComponent } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';

/**
 * Element Plus 会给相邻的 `.el-button` 追加 `margin-left: 12px`。
 * 编辑器的容器（面板工具栏、弹窗底栏、行内操作）基本都用自己的 `gap` 排版，
 * 两者叠加就会变成 12px + gap 的间距，看起来忽大忽小。
 *
 * 这里用双类名（0,4,0）把相邻外边距归零，间距一律由容器决定。
 */
const buttonClass = css({
  '&& + &&': {
    marginLeft: 0,
  },
});

/**
 * 编辑器统一按钮：透传 Element Plus 的全部 props / 事件 / 插槽，
 * 只收敛相邻按钮的默认外边距，避免与容器的 gap 叠加。
 */
export const Button = defineComponent({
  name: 'FcButton',
  inheritAttrs: false,
  props: {
    ...ElButton.props,
    type: {
      type: String,
      default: '',
    },
  },
  emits: ['click'],
  setup(props, { slots, attrs, emit }) {
    return () => (
      <ElButton
        {...props}
        {...attrs}
        class={[buttonClass, attrs.class]}
        onClick={(event: MouseEvent) => emit('click', event)}
        v-slots={slots}
      />
    );
  },
});
