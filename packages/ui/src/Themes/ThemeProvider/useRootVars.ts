import { onBeforeUnmount, watch, type ComputedRef } from 'vue';

/** applyToRoot：teleport 弹层需要 <html> 上的变量；记住被覆盖 key 的原值与优先级，卸载时原样恢复。 */
export function useRootVars(vars: ComputedRef<Record<string, string>>, enabled: () => boolean): void {
  const rootOldValues = new Map<string, { value: string; priority: string }>();
  let rootAppliedKeys: string[] = [];

  const applyToRoot = () => {
    if (!enabled() || typeof document === 'undefined') return;
    const element = document.documentElement;
    const nextVars = vars.value;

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
    if (!enabled() || typeof document === 'undefined') return;
    const element = document.documentElement;
    rootOldValues.forEach((oldValue, key) => {
      if (oldValue.value) element.style.setProperty(key, oldValue.value, oldValue.priority);
      else element.style.removeProperty(key);
    });
    rootOldValues.clear();
    rootAppliedKeys = [];
  };

  onBeforeUnmount(restoreRoot);
}
