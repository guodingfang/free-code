import { defineComponent, ref, watchEffect, nextTick, PropType, Ref } from 'vue';
import { lightTokens, darkTokens, resolveTheme, ThemeVars } from './varConfig';

export interface ThemeScopeProps {
  elementRef?: Ref<HTMLElement | undefined>;
  mode?: 'light' | 'dark';
  overrides?: ThemeVars;
}

export default defineComponent({
  props: {
    elementRef: {
      type: Object as PropType<ThemeScopeProps['elementRef']>,
      default: undefined,
    },
    mode: {
      type: String as PropType<ThemeScopeProps['mode']>,
      default: 'light',
    },
    overrides: {
      type: Object as PropType<ThemeScopeProps['overrides']>,
      default: undefined,
    },
  },
  setup(props: ThemeScopeProps, { expose }) {
    const currentMode = ref(props.mode || 'light');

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

    const updateTheme = (el: HTMLElement, mode: 'light' | 'dark') => {
      const baseTokens = mode === 'dark' ? darkTokens : lightTokens;
      const resolved = resolveTheme(baseTokens);

      // 清理所有可能的主题变量
      const allKeys = new Set([
        ...Object.keys(resolveTheme(lightTokens)),
        ...Object.keys(resolveTheme(darkTokens)),
      ]);
      allKeys.forEach((key) => el.style.removeProperty(key));

      applyVars(resolved, el);

      if (props?.overrides) {
        applyVars(props.overrides, el);
      }
    };

    const setMode = (mode: 'light' | 'dark') => {
      currentMode.value = mode;
      const el = props?.elementRef?.value;
      if (el) nextTick(() => updateTheme(el, mode));
    };

    // 自动响应 elementRef 就绪 + mode 变化，统一处理
    watchEffect(() => {
      const el = props?.elementRef?.value;
      const mode = props.mode || 'light';
      if (el) {
        currentMode.value = mode;
        updateTheme(el, mode);
      }
    });

    // 监听 overrides 变化
    watchEffect(() => {
      const el = props?.elementRef?.value;
      const overrides = props?.overrides;
      if (el && overrides) {
        applyVars(overrides, el);
      }
    });

    expose({ updateTheme, setMode, currentMode });

    return () => null;
  },
});
