import { ElPopover, ElColorPicker } from 'element-plus';
import { defineComponent, ref } from 'vue';
import Themes, { ThemesProps } from './Themes';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { PrimaryButton } from '../Button';

export default defineComponent<Partial<ThemesProps>>({
  props: {
    ...Themes.props,
  },
  setup(props, { slots }) {
    const popoverVisible = ref(false);
    const themesRef = ref();
    const handleClick = () => {
      themesRef.value.updateTheme();
    };
    const selectColor = ref('#409eff');

    // 预定义主题颜色
    const colorList = [
      '#409eff',
      '#DAA96E',
      '#0C819F',
      '#722ed1',
      '#27ae60',
      '#ff5c93',
      '#e74c3c',
      '#fd726d',
      '#f39c12',
      '#9b59b6',
    ];
    return () => (
      <>
        <ElPopover
          width={200}
          visible={popoverVisible.value}
          v-slots={{
            default: () => {
              return (
                <div class={css(cs.flex, cs.fd_c)}>
                  <div class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
                    <span class={css(cs.mr_x2)}>主题色</span>
                    <ElColorPicker v-model={selectColor.value} predefine={colorList} />
                    <PrimaryButton class={css({ marginLeft: 'auto' })} onClick={handleClick} size="small">
                      切换
                    </PrimaryButton>
                  </div>

                  <PrimaryButton
                    class={css(cs.mt_x4)}
                    plain
                    onClick={() => {
                      popoverVisible.value = false;
                    }}
                  >
                    取消
                  </PrimaryButton>
                </div>
              );
            },
            reference: () => (
              <div
                onClick={() => {
                  popoverVisible.value = true;
                }}
              >
                {slots?.default?.()}
              </div>
            ),
          }}
        />
        <Themes ref={themesRef} {...props} color={selectColor.value} type={props.type || 'primary'} />
      </>
    );
  },
});
