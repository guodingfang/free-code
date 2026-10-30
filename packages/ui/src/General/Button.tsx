import { defineComponent } from 'vue';
import { ElButton } from 'element-plus';
import { css } from '@emotion/css';

// Element Plus 给相邻 .el-button 追加 margin-left: 12px，会与容器的 gap 叠加；
// 用双类名（0,4,0）把相邻外边距归零，间距一律由容器决定。
const buttonClass = css({
  '&& + &&': {
    marginLeft: 0,
  },
});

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
