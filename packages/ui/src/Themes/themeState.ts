import { reactive, watch } from 'vue';
import { useDark } from '@vueuse/core';
import { lightTokens, darkTokens, resolveTheme } from './varConfig';
import type { CoreTokens } from './varConfig';

const TOKENS_KEY = 'free-code:theme-tokens';

/**
 * 主题状态单例：mode 复用 vueuse 的 useDark（class + vueuse-color-scheme 持久化，
 * 与 CodeEditor 的 useDark() 天然同步），token 覆盖走本地 reactive + localStorage。
 */

const isDark = useDark();

function load(mode: 'light' | 'dark'): CoreTokens {
  const base = mode === 'light' ? lightTokens : darkTokens;
  if (typeof window === 'undefined') return { ...base };
  try {
    const raw = window.localStorage.getItem(TOKENS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const overrides = parsed?.[mode] || {};
      return { ...base, ...overrides };
    }
  } catch {
    /* ignore */
  }
  return { ...base };
}

const light = reactive<CoreTokens>(load('light'));
const dark = reactive<CoreTokens>(load('dark'));

let appliedKeys: string[] = [];

function persistTokens() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOKENS_KEY, JSON.stringify({ light, dark }));
  } catch {
    /* ignore */
  }
}

function apply() {
  if (typeof document === 'undefined') return;
  const resolved = resolveTheme(isDark.value ? dark : light);
  const el = document.documentElement;
  appliedKeys.forEach((k) => el.style.removeProperty(k));
  appliedKeys = [];
  Object.entries(resolved).forEach(([k, v]) => {
    if (v) {
      el.style.setProperty(k, v);
      appliedKeys.push(k);
    }
  });
  el.setAttribute('data-vxe-ui-theme', isDark.value ? 'dark' : 'light');
}

/** 修改当前 mode 下的某个语义 token */
function setToken(key: keyof CoreTokens, value: string) {
  const tokens = isDark.value ? dark : light;
  tokens[key] = value;
  persistTokens();
  apply();
}

/** 恢复 varConfig.ts 默认值 */
function reset() {
  Object.assign(light, lightTokens);
  Object.assign(dark, darkTokens);
  persistTokens();
  apply();
}

// 切换暗色时重放主题
watch(isDark, () => apply());

// 模块加载时应用一次（初始化）
apply();

export function useTheme() {
  return { isDark, light, dark, setToken, reset, apply };
}
