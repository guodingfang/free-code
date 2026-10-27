import { ElPopover } from 'element-plus';
import { defineComponent } from 'vue';
import { Moon, RotateCcw, Sun } from '@free-code/icons';
import { useThemePopover } from './composables/useThemePopover';
import SwatchGrid from './components/SwatchGrid';
import {
  colorInputClass,
  colorValueClass,
  customColorClass,
  customDotClass,
  footerClass,
  modeButtonActiveClass,
  modeButtonClass,
  modeGroupClass,
  panelClass,
  referenceClass,
  referenceIconClass,
  referenceLabelClass,
  resetButtonClass,
  sectionClass,
  sectionTitleClass,
} from './styles';

/**
 * 主题设置气泡：明暗模式分段切换 + 预置主题色色板 + 自定义颜色 / 恢复默认。
 *
 * 可见性由外部 ref 控制，同时接住 `update:visible`——否则点空白处 Popover 不会关。
 */
export default defineComponent({
  setup(_, { slots }) {
    const theme = useThemePopover();

    return () => (
      <ElPopover
        width={288}
        trigger="click"
        placement="bottom-end"
        showArrow={false}
        offset={10}
        popperStyle={{ padding: '0', borderRadius: '12px', background: 'var(--background-color-white)' }}
        visible={theme.popoverVisible.value}
        onUpdate:visible={(value: boolean) => (theme.popoverVisible.value = value)}
        v-slots={{
          default: () => (
            <div class={panelClass}>
              <div class={sectionClass}>
                <div class={sectionTitleClass}>模式</div>
                <div class={modeGroupClass}>
                  <button
                    type="button"
                    class={[modeButtonClass, !theme.isDark.value ? modeButtonActiveClass : ''].join(' ')}
                    aria-pressed={!theme.isDark.value}
                    onClick={() => (theme.isDark.value = false)}
                  >
                    <Sun size={14} />
                    <span>浅色</span>
                  </button>
                  <button
                    type="button"
                    class={[modeButtonClass, theme.isDark.value ? modeButtonActiveClass : ''].join(' ')}
                    aria-pressed={theme.isDark.value}
                    onClick={() => (theme.isDark.value = true)}
                  >
                    <Moon size={14} />
                    <span>深色</span>
                  </button>
                </div>
              </div>

              <div class={sectionClass}>
                <div class={sectionTitleClass}>
                  <span>主题色</span>
                  <span class={colorValueClass}>{theme.colorText.value}</span>
                </div>
                <SwatchGrid
                  colors={theme.presetColors.value}
                  normalizedColor={theme.normalizedColor.value}
                  onPick={(color: string) => (theme.currentColor.value = color)}
                />
              </div>

              <div class={footerClass}>
                <label class={customColorClass} title="自定义主题色">
                  <span class={customDotClass} style={{ background: theme.currentColor.value }} />
                  <span>自定义颜色</span>
                  <input
                    type="color"
                    class={colorInputClass}
                    aria-label="自定义主题色"
                    value={theme.colorInputValue.value}
                    onInput={theme.handleCustomColorInput}
                  />
                </label>
                <button type="button" class={resetButtonClass} onClick={() => theme.reset()}>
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
                  <span class={referenceLabelClass}>主题色</span>
                  <span class={referenceIconClass}>
                    {theme.isDark.value ? <Moon size={16} /> : <Sun size={16} />}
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
