import { defineComponent, PropType, ref, Ref } from 'vue';
import { ElIcon, ElInputNumber, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Moon, Sunny } from '@element-plus/icons-vue';
import { ThemesPopover } from '@free-code/ui';

export default defineComponent({
  props: {
    pageWidth: {
      type: Number,
      default: 0,
    },
    editorRef: {
      type: Object as PropType<Ref<HTMLElement>>,
      default: null,
    },
    changePageWidth: {
      type: Function,
      default: null,
    },
  },
  setup(props) {
    const theme = ref('light');

    const a = {
      'v-slots': {
        default: () => <div>123</div>,
      },
    };

    const handleChange = (value?: number) => {
      props.changePageWidth(value);
    };

    return () => (
      <div class={css(cs.flex, cs.ai_c, cs.jc_fe, cs.fs_14, cs.co_Grey2)}>
        <div class={css(cs.flex, cs.ai_c)}>
          <ElSelect>
            <ElOption label="1" value="1" v-slots={a['v-slots']} />
            <ElOption label="2" value="2" />
          </ElSelect>
        </div>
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
        <ThemesPopover elementRef={props.editorRef}>
          <div class={css(cs.ml_x6, cs.flex, cs.ai_c)}>
            <span class={css(cs.pr_x2)}>主题色</span>
            <ElIcon size="16">{theme.value === 'light' ? <Sunny /> : <Moon />}</ElIcon>
          </div>
        </ThemesPopover>
      </div>
    );
  },
});
