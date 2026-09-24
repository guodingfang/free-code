import { ElPopover, ElColorPicker, ElSwitch, ElIcon } from 'element-plus';
import { defineComponent, computed, ref } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { useTheme } from './themeState';
import { Sunny, Moon } from '@element-plus/icons-vue';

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

export default defineComponent({
  setup(_, { slots }) {
    const { isDark, light, dark, setToken } = useTheme();

    const popoverVisible = ref(false);

    const selectColor = computed({
      get: () => (isDark.value ? dark : light)['--primary-color'],
      set: (value: string) => setToken('--primary-color', value),
    });

    const toggleDark = () => {
      isDark.value = !isDark.value;
    };

    return () => (
      <ElPopover
        width={280}
        visible={popoverVisible.value}
        v-slots={{
          default: () => (
            <div class={css(cs.flex, cs.fd_c)}>
              {/* 暗色模式切换 */}
              <div class={css(cs.flex, cs.ai_c, cs.jc_sb, cs.mb_x4)}>
                <div class={css(cs.flex, cs.ai_c)}>
                  <ElIcon size="16" class={css(cs.mr_x2)}>
                    {isDark.value ? <Moon /> : <Sunny />}
                  </ElIcon>
                  <span>暗色模式</span>
                </div>
                <ElSwitch model-value={isDark.value} onChange={toggleDark} />
              </div>

              {/* 主题色选择 */}
              <div class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
                <span>主题色</span>
                <ElColorPicker v-model={selectColor.value} predefine={colorList} />
              </div>
            </div>
          ),
          reference: () => (
            <div
              class={css(cs.flex, cs.ai_c)}
              style={{ cursor: 'pointer', marginRight: '16px' }}
              onClick={() => {
                popoverVisible.value = !popoverVisible.value;
              }}
            >
              {slots?.default?.() || (
                <>
                  <span class={css(cs.pr_x2)}>主题色</span>
                  <ElIcon size="16">{isDark.value ? <Moon /> : <Sunny />}</ElIcon>
                </>
              )}
            </div>
          ),
        }}
      />
    );
  },
});
