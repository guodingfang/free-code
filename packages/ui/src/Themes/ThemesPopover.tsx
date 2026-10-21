import { ElPopover } from 'element-plus';
import { defineComponent, computed, onBeforeUnmount, ref, watch } from 'vue';
import { css } from '@emotion/css';
import { Check, Moon, RotateCcw, Sun } from '@free-code/icons';
import { useTheme } from './themeState';
import { darkTokens, lightTokens } from './varConfig';

/**
 * 预置主题色（不含默认色）：默认色随明暗模式不同，由 currentDefault 动态放在首位。
 * 11 个固定色 + 1 个默认色，六列两行刚好排满。
 */
const PRESET_COLORS = [
  '#409eff',
  '#0C819F',
  '#722ed1',
  '#27ae60',
  '#ff5c93',
  '#e74c3c',
  '#fd726d',
  '#f39c12',
  '#9b59b6',
  '#13c2c2',
  '#DAA96E',
];

/** 统一成小写 #rrggbb：预置色比较、原生取色器回填都只认这个格式 */
function normalizeHex(value?: string): string {
  const text = (value || '').trim().toLowerCase();
  const shortHex = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(text);
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`;
  }
  return /^#[0-9a-f]{6}$/.test(text) ? text : '';
}

// ==================== 样式 ====================

const panelClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  padding: '14px',
});

const sectionClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

const sectionTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  fontSize: '12px',
  fontWeight: 500,
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

const colorValueClass = css({
  fontFamily: 'var(--font-family-mono)',
  fontSize: '11px',
  fontWeight: 400,
  letterSpacing: '.02em',
  color: 'var(--foreground-color-secondary)',
});

/** 明暗模式分段控件：比开关更直观，两个选项一眼可见 */
const modeGroupClass = css({
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '2px',
  padding: '3px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '9px',
  background: 'var(--background-color-subtle)',
});

const modeButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '6px',
  height: '30px',
  padding: 0,
  border: 'none',
  borderRadius: '7px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, box-shadow .15s',
  '&:hover': { color: 'var(--foreground-color)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

const modeButtonActiveClass = css({
  background: 'var(--background-color-white)',
  color: 'var(--foreground-color-emphasis)',
  fontWeight: 600,
  boxShadow: '0 1px 2px rgba(0, 0, 0, .12)',
  '&:hover': { background: 'var(--background-color-white)', color: 'var(--foreground-color-emphasis)' },
});

const swatchGridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  gap: '8px',
});

const swatchClass = css({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  height: '28px',
  padding: 0,
  border: '1px solid rgba(0, 0, 0, .06)',
  borderRadius: '7px',
  cursor: 'pointer',
  transition: 'transform .15s ease, box-shadow .15s ease',
  '&:hover': { transform: 'translateY(-1px)', boxShadow: '0 4px 10px rgba(0, 0, 0, .18)' },
  '&:active': { transform: 'translateY(0)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '2px' },
});

/** 选中态：用色块自身的颜色做外圈，背景色不同的主题下都成立 */
const swatchSelectedClass = css({
  outline: '2px solid var(--swatch-color)',
  outlineOffset: '2px',
});

const swatchCheckClass = css({
  color: '#fff',
  filter: 'drop-shadow(0 1px 1px rgba(0, 0, 0, .45))',
});

const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  paddingTop: '12px',
  borderTop: '1px solid var(--border-color-light)',
});

const customColorClass = css({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '7px',
  height: '26px',
  padding: '0 8px 0 6px',
  borderRadius: '6px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color)' },
  '&:focus-within': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

const customDotClass = css({
  width: '12px',
  height: '12px',
  flexShrink: 0,
  borderRadius: '50%',
  boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, .12)',
});

/** 原生取色器铺满整行，点文字也能唤起，且不会像弹层那样把 Popover 点关 */
const colorInputClass = css({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  padding: 0,
  border: 'none',
  opacity: 0,
  cursor: 'pointer',
});

const resetButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  height: '26px',
  padding: '0 8px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color-emphasis)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '1px' },
});

const referenceClass = css({
  display: 'inline-flex',
  alignItems: 'center',
});

/**
 * 主题设置气泡：明暗模式分段切换 + 预置主题色色板 + 自定义颜色 / 恢复默认。
 *
 * 可见性由外部 ref 控制，同时接住 `update:visible`——否则点空白处 Popover 不会关。
 */
export default defineComponent({
  setup(_, { slots }) {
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

    return () => (
      <ElPopover
        width={288}
        trigger="click"
        placement="bottom-end"
        showArrow={false}
        offset={10}
        popperStyle={{ padding: '0', borderRadius: '12px', background: 'var(--background-color-white)' }}
        visible={popoverVisible.value}
        onUpdate:visible={(value: boolean) => (popoverVisible.value = value)}
        v-slots={{
          default: () => (
            <div class={panelClass}>
              <div class={sectionClass}>
                <div class={sectionTitleClass}>模式</div>
                <div class={modeGroupClass}>
                  <button
                    type="button"
                    class={[modeButtonClass, !isDark.value ? modeButtonActiveClass : ''].join(' ')}
                    aria-pressed={!isDark.value}
                    onClick={() => (isDark.value = false)}
                  >
                    <Sun size={14} />
                    <span>浅色</span>
                  </button>
                  <button
                    type="button"
                    class={[modeButtonClass, isDark.value ? modeButtonActiveClass : ''].join(' ')}
                    aria-pressed={isDark.value}
                    onClick={() => (isDark.value = true)}
                  >
                    <Moon size={14} />
                    <span>深色</span>
                  </button>
                </div>
              </div>

              <div class={sectionClass}>
                <div class={sectionTitleClass}>
                  <span>主题色</span>
                  <span class={colorValueClass}>{colorText.value}</span>
                </div>
                <div class={swatchGridClass}>
                  {presetColors.value.map((color, index) => {
                    const selected = normalizedColor.value === color.toLowerCase();
                    const isDefault = index === 0;
                    return (
                      <button
                        type="button"
                        key={`${index}-${color}`}
                        class={[swatchClass, selected ? swatchSelectedClass : ''].join(' ')}
                        style={`background: ${color}; --swatch-color: ${color}`}
                        title={isDefault ? `默认主题色 ${color.toUpperCase()}` : color.toUpperCase()}
                        aria-label={`使用${isDefault ? '默认' : ''}主题色 ${color.toUpperCase()}`}
                        aria-pressed={selected}
                        onClick={() => (currentColor.value = color)}
                      >
                        {selected ? <Check size={14} strokeWidth={3} class={swatchCheckClass} /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div class={footerClass}>
                <label class={customColorClass} title="自定义主题色">
                  <span class={customDotClass} style={{ background: currentColor.value }} />
                  <span>自定义颜色</span>
                  <input
                    type="color"
                    class={colorInputClass}
                    aria-label="自定义主题色"
                    value={colorInputValue.value}
                    onInput={handleCustomColorInput}
                  />
                </label>
                <button type="button" class={resetButtonClass} onClick={() => reset()}>
                  <RotateCcw size={12} />
                  <span>恢复默认</span>
                </button>
              </div>
            </div>
          ),
          reference: () => (
            <div
              class={referenceClass}
              // 传了自定义触发内容时由调用方自己控制间距，不再补默认的 16px 右边距
              style={slots.default ? undefined : { marginRight: '16px' }}
            >
              {slots?.default?.() || (
                <>
                  <span class={css({ paddingRight: '8px', cursor: 'pointer' })}>主题色</span>
                  <span class={css({ cursor: 'pointer' })}>
                    {isDark.value ? <Moon size={16} /> : <Sun size={16} />}
                  </span>
                </>
              )}
            </div>
          ),
        }}
      />
    );
  },
});
