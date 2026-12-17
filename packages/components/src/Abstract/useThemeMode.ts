import { onBeforeUnmount, onMounted, readonly, ref, watch, type Ref } from 'vue';

export type ThemeMode = 'light' | 'dark';

function readMode(target: Element | null): ThemeMode {
  const scope = target?.closest('[data-theme-scope]') as HTMLElement | null;
  const scopeMode = scope?.getAttribute('data-theme-mode');
  if (scopeMode === 'light' || scopeMode === 'dark') return scopeMode;
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function scopeOf(target: Element | null): Element | null {
  return target?.closest('[data-theme-scope]') ?? (typeof document !== 'undefined' ? document.documentElement : null);
}

/**
 * 最近的主题作用域（元素级样式集可以覆盖页面主题），不能只读 <html>.dark。
 * 主题切换时 ThemeProvider 会更新 data-theme-mode / data-theme-version，靠 MutationObserver 同步。
 */
export function useThemeMode(target: Ref<HTMLElement | null | undefined>) {
  const mode = ref<ThemeMode>(readMode(null));
  let observer: MutationObserver | undefined;
  let observed: Element | null = null;

  const sync = () => {
    mode.value = readMode(target.value ?? null);
  };

  const observe = () => {
    const element = target.value ?? null;
    if (!element || typeof MutationObserver === 'undefined') return;
    const scope = scopeOf(element);
    if (!scope) return;
    if (scope !== observed) {
      observer?.disconnect();
      observed = scope;
      observer = new MutationObserver(sync);
      observer.observe(scope, {
        attributes: true,
        attributeFilter: ['data-theme-mode', 'data-theme-version', 'class', 'style'],
      });
    }
    sync();
  };

  onMounted(observe);
  watch(target, observe, { flush: 'post' });
  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = undefined;
    observed = null;
  });

  return readonly(mode);
}
