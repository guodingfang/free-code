import { reactive, watch, ref, watchEffect } from 'vue';
import { lightTokens, darkTokens, resolveTheme } from './varConfig';
import type { CoreTokens } from './varConfig';

const TOKENS_KEY = 'free-code:theme-tokens-v2';
/** v1 把「当时的整套默认值」也写进了快照，见 readInitialOverrides 的迁移说明 */
const LEGACY_TOKENS_KEY = 'free-code:theme-tokens';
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
 * - 仅在 isDark 变化时写回 `vueuse-color-scheme`（仍在使用 vueuse useDark 的组件，以及下次启动从 localStorage 恢复）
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

type TokenOverrides = Partial<Record<keyof CoreTokens, string>>;
type StoredOverrides = { light: TokenOverrides; dark: TokenOverrides };

function readStoredTokens(key: string): StoredOverrides {
  if (typeof window === 'undefined') return { light: {}, dark: {} };
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { light: {}, dark: {} };
    const parsed = JSON.parse(raw);
    return { light: parsed?.light || {}, dark: parsed?.dark || {} };
  } catch {
    return { light: {}, dark: {} };
  }
}

/**
 * 只保存与内置默认值不同的键。
 * 早期版本保存的是整套 token 快照，导致 tokenCatalog 升级后旧值仍然生效；
 * 现在默认值永远来自代码，本地只叠加用户真正改过的项。
 */
function diffFromDefaults(tokens: CoreTokens, defaults: CoreTokens): TokenOverrides {
  return Object.fromEntries(
    (Object.keys(defaults) as (keyof CoreTokens)[])
      .filter((key) => tokens[key] !== defaults[key])
      .map((key) => [key, tokens[key]]),
  ) as TokenOverrides;
}

function readInitialOverrides(): StoredOverrides {
  if (typeof window === 'undefined') return { light: {}, dark: {} };
  let hasCurrentSnapshot = false;
  try {
    hasCurrentSnapshot = Boolean(window.localStorage.getItem(TOKENS_KEY));
  } catch {
    /* ignore */
  }
  if (hasCurrentSnapshot) return readStoredTokens(TOKENS_KEY);

  // v1 迁移：快照里混着当年的默认值，无法区分「改过」和「没改过」。
  // 用户在界面上唯一能改的是主题色，只迁移它，其余回到新版默认值。
  const legacy = readStoredTokens(LEGACY_TOKENS_KEY);
  const pickPrimary = (mode: 'light' | 'dark'): TokenOverrides => {
    const color = legacy[mode]['--primary-color'];
    return color ? { '--primary-color': color } : {};
  };
  return { light: pickPrimary('light'), dark: pickPrimary('dark') };
}

const initialOverrides = readInitialOverrides();
const light = reactive<CoreTokens>({ ...lightTokens, ...initialOverrides.light });
const dark = reactive<CoreTokens>({ ...darkTokens, ...initialOverrides.dark });

let appliedKeys: string[] = [];

function persistTokens() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({
        light: diffFromDefaults(light, lightTokens),
        dark: diffFromDefaults(dark, darkTokens),
      }),
    );
    // 迁移完成后旧快照不再需要，留着只会被下一次读取误用
    window.localStorage.removeItem(LEGACY_TOKENS_KEY);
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
