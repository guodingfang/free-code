import { reactive, watch, ref, watchEffect } from 'vue';
import { lightTokens, darkTokens, resolveTheme } from './varConfig';
import type { CoreTokens } from './varConfig';

const TOKENS_KEY = 'free-code:theme-tokens';
const DARK_STORAGE_KEY = 'vueuse-color-scheme';

/**
 * 主题状态单例。
 *
 * 暗色以 `html.dark` 类为唯一事实来源，而不是各自维护一套独立持久化：
 * - admin 由 PureAdmin 的 `dataThemeChange` 直接增删 `html.dark` 类（持久化在它自己的 storage）
 * - editor/renderer 由 ThemesPopover 切换 `isDark.value`
 * 两者最终都落在同一个类上，因此：
 * - 初始值优先读当前 DOM 类，避免模块加载时用过期持久化覆盖外部已设置的暗色
 * - `isDark.value` 程序写入会同步改写 `html.dark` 类（供 ThemesPopover 切换）
 * - 外部改写 `html.dark` 类（如 PureAdmin 设置抽屉）通过 MutationObserver 同步回 isDark
 * - 仅在 isDark 变化时写回 `vueuse-color-scheme`（与 CodeEditor 的 useDark() 共享，保证 editor 恢复）
 *
 * token 覆盖仍走本地 reactive + localStorage。
 */
const DARK_CLASS = 'dark';

function hasDarkClass(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains(DARK_CLASS);
}

/** 初始值：DOM 类优先；无类时回退到持久化的颜色方案（兼容 CodeEditor 写入的 vueuse-color-scheme） */
function readInitialDark(): boolean {
  if (hasDarkClass()) return true;
  if (typeof window === 'undefined') return false;
  try {
    const storedScheme = window.localStorage.getItem(DARK_STORAGE_KEY);
    if (storedScheme === 'dark') return true;
    if (storedScheme === 'light') return false;
  } catch {
    /* ignore */
  }
  return false;
}

const isDark = ref<boolean>(readInitialDark());

// 程序写入 isDark 时同步 html.dark 类（watchEffect 初始化时也会按初始值应用一次）
watchEffect(() => {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle(DARK_CLASS, isDark.value);
});

// 外部（如 PureAdmin）改写 html.dark 类时同步回 isDark，进而触发 apply()
if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
  const observer = new MutationObserver(() => {
    const next = hasDarkClass();
    if (next !== isDark.value) isDark.value = next;
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}

// 仅在实际切换时写回持久化（避免 admin 加载时误覆盖 editor 的偏好）
watch(isDark, (value) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DARK_STORAGE_KEY, value ? 'dark' : 'light');
  } catch {
    /* ignore */
  }
});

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
  const element = document.documentElement;
  appliedKeys.forEach((key) => element.style.removeProperty(key));
  appliedKeys = [];
  Object.entries(resolved).forEach(([key, value]) => {
    if (value) {
      element.style.setProperty(key, value);
      appliedKeys.push(key);
    }
  });
  element.setAttribute('data-vxe-ui-theme', isDark.value ? 'dark' : 'light');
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

// 模块加载时应用一次（isDark 已按当前 DOM 类初始化）
apply();

export function useTheme() {
  return { isDark, light, dark, setToken, reset, apply };
}
