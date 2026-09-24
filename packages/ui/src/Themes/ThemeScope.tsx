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

    const applyVars = (vars: ThemeVars, element: HTMLElement) => {
      Object.entries(vars).forEach(([key, value]) => {
        element.style.setProperty(key, value);
      });
    };

    const removeVars = (vars: ThemeVars, element: HTMLElement) => {
      Object.keys(vars).forEach((key) => {
        element.style.removeProperty(key);
      });
    };

    const updateTheme = (element: HTMLElement, mode: 'light' | 'dark') => {
      const baseTokens = mode === 'dark' ? darkTokens : lightTokens;
      const resolved = resolveTheme(baseTokens);

      // 清理所有可能的主题变量
      const allKeys = new Set([
        ...Object.keys(resolveTheme(lightTokens)),
        ...Object.keys(resolveTheme(darkTokens)),
      ]);
      allKeys.forEach((key) => element.style.removeProperty(key));

      applyVars(resolved, element);

      if (props?.overrides) {
        applyVars(props.overrides, element);
      }
    };

    const setMode = (mode: 'light' | 'dark') => {
      currentMode.value = mode;
      const element = props?.elementRef?.value;
      if (element) nextTick(() => updateTheme(element, mode));
    };

    // 自动响应 elementRef 就绪 + mode 变化，统一处理
    watchEffect(() => {
      const element = props?.elementRef?.value;
      const mode = props.mode || 'light';
      if (element) {
        currentMode.value = mode;
        updateTheme(element, mode);
      }
    });

    // 监听 overrides 变化
    watchEffect(() => {
      const element = props?.elementRef?.value;
      const overrides = props?.overrides;
      if (element && overrides) {
        applyVars(overrides, element);
      }
    });

    expose({ updateTheme, setMode, currentMode });

    return () => null;
  },
});
