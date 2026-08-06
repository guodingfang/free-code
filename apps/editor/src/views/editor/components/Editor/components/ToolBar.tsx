import { defineComponent } from 'vue';
import { ElInputNumber } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

export default defineComponent({
  props: {
    pageWidth: {
      type: Number,
      default: 0,
    },
    changePageWidth: {
      type: Function,
      default: null,
    },
  },
  setup(props) {
    const handleChange = (value?: number) => {
      props.changePageWidth(value);
    };

    return () => (
      <div class={css(cs.flex, cs.ai_c, cs.jc_fe, cs.fs_14, cs.co_Grey2)}>
        <div class={css(cs.flex, cs.ai_c)}>
          <span class={css(cs.pr_x2)}>画布宽度</span>
          <ElInputNumber
            class={css(cs.w_x16, {
              '.el-input-number__decrease, .el-input-number__increase': {
                width: '20px',
                borderLeft: 'none !important',
              },
              '.el-input__wrapper': {
                paddingLeft: '0px !important',
                paddingRight: '20px !important',
                background: 'transparent',
                border: 'none !important',
                boxShadow: 'none !important',
              },
            })}
            modelValue={props.pageWidth}
            controls-position="right"
            onChange={handleChange}
          />
        </div>
      </div>
    );
  },
});
