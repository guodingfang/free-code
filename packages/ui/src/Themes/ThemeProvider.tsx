import {
  computed,
  defineComponent,
  inject,
  onBeforeUnmount,
  PropType,
  provide,
  ref,
  watch,
  type ComputedRef,
  type InjectionKey,
} from 'vue';
import { composeStyleSetTokens, THEME_POPPER_CLASS_KEY, type StyleSet, type StyleSetMode } from '@free-code/types';
import { darkTokens, lightTokens, type CoreTokens } from './tokenCatalog';
import { resolveLayoutVars, resolveThemeTokens } from './varConfig';

export interface ThemeContext {
  mode: ComputedRef<StyleSetMode>;
  styleSetIds: ComputedRef<string[]>;
  styleSets: ComputedRef<StyleSet[]>;
  /** 合并后的核心 token（未经过适配器） */
  tokens: ComputedRef<Record<string, string>>;
  /** 最终 CSS 变量（核心 + EP + vxe；根层额外含布局常量） */
  vars: ComputedRef<Record<string, string>>;
}

export const THEME_CONTEXT_KEY: InjectionKey<ThemeContext> = Symbol('free-code-theme');

/** 每个 Provider 一个唯一的弹层作用域 class，供 teleport 到 body 的 Element Plus 弹层挂载 */
let popperScopeSeed = 0;

function readRootMode(): StyleSetMode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** 父级未指定 mode 时，跟随 html.dark（admin/editor 的既有明暗切换） */
function useRootModeFallback() {
  const rootMode = ref<StyleSetMode>(readRootMode());
  let observer: MutationObserver | null = null;
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => {
      rootMode.value = readRootMode();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  onBeforeUnmount(() => observer?.disconnect());
  return rootMode;
}

const ThemeProvider = defineComponent({
  name: 'ThemeProvider',
  props: {
    /** 当前模式；不传则继承父 Provider，再兜底 html.dark */
    mode: { type: String as PropType<StyleSetMode>, default: undefined },
    /** 样式集目录；不传则继承 */
    styleSets: { type: Array as PropType<StyleSet[]>, default: undefined },
    /** 本层追加的有序样式集；不传或 [] 表示不追加 */
    styleSetIds: { type: Array as PropType<string[]>, default: undefined },
    /** 当前模式的完整基础 token；不传则继承或使用内置 light/dark 默认 */
    tokens: { type: Object as PropType<Partial<Record<string, string>>>, default: undefined },
    /** 是否把变量同步到 <html>，供 teleport 弹层使用；默认 false */
    applyToRoot: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const parent = inject(THEME_CONTEXT_KEY, null);
    const rootMode = useRootModeFallback();

    const mode = computed<StyleSetMode>(() => props.mode ?? parent?.mode.value ?? rootMode.value);

    const styleSets = computed<StyleSet[]>(() => props.styleSets ?? parent?.styleSets.value ?? []);

    const styleSetIds = computed<string[]>(() => [...(parent?.styleSetIds.value ?? []), ...(props.styleSetIds ?? [])]);

    const baseTokens = computed<Record<string, string>>(() => {
      if (props.tokens) {
        return { ...(mode.value === 'dark' ? darkTokens : lightTokens), ...props.tokens };
      }
      if (parent) return parent.tokens.value;
      return mode.value === 'dark' ? darkTokens : lightTokens;
    });

    const mergedTokens = computed<Record<string, string>>(() => ({
      ...baseTokens.value,
      ...composeStyleSetTokens(styleSets.value, styleSetIds.value, mode.value),
    }));

    const vars = computed<Record<string, string>>(() => ({
      ...resolveThemeTokens(mergedTokens.value as CoreTokens),
      // 布局变量只在根层出现，避免元素级 Provider 重复写入
      ...(parent ? {} : resolveLayoutVars()),
    }));

    // —— 弹层作用域 ——
    // Element Plus 的日期面板/下拉等默认 teleport 到 <body>，脱离了这层包裹，读不到作用域里
    // 重写过的 --el-* 变量（画布里日期选中色仍是默认蓝就是这个原因）。
    // 这里下发一个唯一 class，并注入同名选择器的变量块；组件把它合并进 popper-class。
    const popperClassName = `fc-theme-popper-${(popperScopeSeed += 1)}`;
    provide(THEME_POPPER_CLASS_KEY, popperClassName);

    const popperCss = computed(() => {
      const declarations = Object.entries(vars.value)
        // 花括号会把变量值变成选择器注入，直接跳过这类异常值
        .filter(([, value]) => value && !/[{}]/.test(value))
        .map(([key, value]) => `${key}:${value};`)
        .join('');
      return `.${popperClassName}{${declarations}}`;
    });

    // 版本号：给 ECharts 等无法感知 CSS 变量变化的消费者观察
    const version = ref(0);
    watch(
      () => vars.value,
      () => {
        version.value += 1;
      },
      { deep: true, flush: 'post' },
    );

    // ========== applyToRoot：teleport 弹层需要 <html> 上的变量 ==========
    const rootOldValues = new Map<string, { value: string; priority: string }>();
    let rootAppliedKeys: string[] = [];

    const applyToRoot = () => {
      if (!props.applyToRoot || typeof document === 'undefined') return;
      const element = document.documentElement;
      const nextVars = vars.value;

      // 恢复本轮不再存在的 key
      rootAppliedKeys.forEach((key) => {
        if (key in nextVars) return;
        const oldValue = rootOldValues.get(key);
        if (oldValue) {
          if (oldValue.value) element.style.setProperty(key, oldValue.value, oldValue.priority);
          else element.style.removeProperty(key);
        }
        rootOldValues.delete(key);
      });

      const nextKeys: string[] = [];
      Object.entries(nextVars).forEach(([key, value]) => {
        if (!value) return;
        if (!rootOldValues.has(key)) {
          rootOldValues.set(key, {
            value: element.style.getPropertyValue(key),
            priority: element.style.getPropertyPriority(key),
          });
        }
        element.style.setProperty(key, value);
        nextKeys.push(key);
      });
      rootAppliedKeys = nextKeys;
    };

    watch(vars, applyToRoot, { immediate: true, deep: true, flush: 'post' });

    const restoreRoot = () => {
      if (!props.applyToRoot || typeof document === 'undefined') return;
      const element = document.documentElement;
      rootOldValues.forEach((oldValue, key) => {
        if (oldValue.value) element.style.setProperty(key, oldValue.value, oldValue.priority);
        else element.style.removeProperty(key);
      });
      rootOldValues.clear();
      rootAppliedKeys = [];
    };

    onBeforeUnmount(restoreRoot);

    const context: ThemeContext = {
      mode,
      styleSetIds,
      styleSets,
      tokens: mergedTokens,
      vars,
    };
    provide(THEME_CONTEXT_KEY, context);

    return () => (
      <div
        data-theme-scope
        data-theme-mode={mode.value}
        data-theme-version={version.value}
        style={{
          display: 'contents',
          colorScheme: mode.value === 'dark' ? 'dark' : 'light',
          color: vars.value['--foreground-color'],
          fontFamily: vars.value['--font-family-base'],
          fontSize: vars.value['--font-size-base'],
          lineHeight: vars.value['--line-height-base'],
          letterSpacing: vars.value['--letter-spacing-base'],
          ...vars.value,
        }}
      >
        {/* 给 teleport 到 body 的 EP 弹层用的变量块（见 popperCss 注释） */}
        <style>{popperCss.value}</style>
        {slots.default?.()}
      </div>
    );
  },
});

export { ThemeProvider };
export default ThemeProvider;
