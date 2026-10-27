import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue';
import { useTheme } from '../../themeState';
import { darkTokens, lightTokens } from '../../varConfig';
import { PRESET_COLORS } from '../constants';
import { normalizeHex } from '../utils';

export interface ThemePopoverApi {
  isDark: Ref<boolean>;
  popoverVisible: Ref<boolean>;
  currentColor: Ref<string>;
  normalizedColor: ComputedRef<string>;
  colorInputValue: ComputedRef<string>;
  colorText: ComputedRef<string>;
  presetColors: ComputedRef<string[]>;
  handleCustomColorInput: (event: Event) => void;
  reset: () => void;
}

/** 主题气泡的状态：可见性（含 Esc 关闭）、当前主色、默认色与预置色板 */
export function useThemePopover(): ThemePopoverApi {
  const { isDark, light, dark, setToken, reset } = useTheme();

  const popoverVisible = ref(false);

  /** Esc 关闭：焦点可能还在触发按钮上，弹层自身收不到按键，只能挂在 document 上 */
  const handleEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') popoverVisible.value = false;
  };
  watch(popoverVisible, (visible) => {
    if (visible) document.addEventListener('keydown', handleEscape);
    else document.removeEventListener('keydown', handleEscape);
  });
  onBeforeUnmount(() => document.removeEventListener('keydown', handleEscape));

  const currentColor = computed({
    get: () => (isDark.value ? dark : light)['--primary-color'] || '#409eff',
    set: (value: string) => setToken('--primary-color', value),
  });

  const normalizedColor = computed(() => normalizeHex(currentColor.value));
  const colorInputValue = computed(() => normalizedColor.value || '#409eff');
  const colorText = computed(() => (currentColor.value || '').toUpperCase() || '—');
  /** 当前明暗模式的默认主色：放在色板首位，保证未自定义时也有明确的选中项 */
  const defaultPrimary = computed(() => (isDark.value ? darkTokens : lightTokens)['--primary-color']);
  const presetColors = computed(() => [defaultPrimary.value, ...PRESET_COLORS]);

  const handleCustomColorInput = (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (target?.value) currentColor.value = target.value;
  };

  return {
    isDark,
    popoverVisible,
    currentColor,
    normalizedColor,
    colorInputValue,
    colorText,
    presetColors,
    handleCustomColorInput,
    reset,
  };
}
