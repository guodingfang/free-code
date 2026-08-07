import { ElPopover, ElColorPicker, ElSwitch, ElIcon } from 'element-plus';
import { defineComponent, ref, watch } from 'vue';
import { useDark, useToggle } from '@vueuse/core';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { lightTokens, darkTokens, resolveTheme, ThemeVars } from './varConfig';
import { Sunny, Moon } from '@element-plus/icons-vue';

const applyVars = (vars: ThemeVars, el: HTMLElement) => {
  Object.entries(vars).forEach(([key, value]) => {
    el.style.setProperty(key, value);
  });
};

const removeVars = (vars: ThemeVars, el: HTMLElement) => {
  Object.keys(vars).forEach((key) => {
    el.style.removeProperty(key);
  });
};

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
    const isDark = useDark();
    const toggleDark = useToggle(isDark);

    // 缓存上一次应用的完整变量集，用于切换时清理
    let previousVars: ThemeVars = {};

    const updateModeVars = (dark: boolean) => {
      const el = document.documentElement;
      const baseTokens = dark ? darkTokens : lightTokens;
      const resolved = resolveTheme(baseTokens);

      // 先清再写
      removeVars(previousVars, el);
      applyVars(resolved, el);
      previousVars = resolved;

      el.setAttribute('data-vxe-ui-theme', dark ? 'dark' : 'light');
    };

    // 初始化 & 监听暗色模式切换
    updateModeVars(isDark.value);
    watch(isDark, (val) => updateModeVars(val));

    // 主题色选择
    const popoverVisible = ref(false);
    const selectColor = ref(isDark.value ? darkTokens['--primary-color'] : lightTokens['--primary-color']);

    const handleColorChange = () => {
      const el = document.documentElement;
      const baseTokens = isDark.value ? { ...darkTokens } : { ...lightTokens };
      baseTokens['--primary-color'] = selectColor.value;

      const resolved = resolveTheme(baseTokens);
      removeVars(previousVars, el);
      applyVars(resolved, el);
      previousVars = resolved;
    };

    // 暗色切换时同步 color picker 的默认值
    watch(isDark, (val) => {
      selectColor.value = val ? darkTokens['--primary-color'] : lightTokens['--primary-color'];
    });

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
                <ElSwitch model-value={isDark.value} onChange={() => toggleDark()} />
              </div>

              {/* 主题色选择 */}
              <div class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
                <span>主题色</span>
                <ElColorPicker v-model={selectColor.value} predefine={colorList} onChange={handleColorChange} />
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
