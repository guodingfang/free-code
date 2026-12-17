import { computed, defineComponent, ref, type CSSProperties } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, ValueIcon, useThemeMode } from '../../Abstract';
import {
  arrowCss,
  compareRowCss,
  compareTextCss,
  compareValueCss,
  labelCss,
  rootCss,
  textCss,
  unitCss,
  valueCss,
  valueRowCss,
} from './styles';
import { displayStatValue, resolveStatCompare } from './logic';

const cssSize = (value: unknown): string | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  return /^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value);
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const rootRef = ref<HTMLElement | null>(null);
    const mode = useThemeMode(rootRef);
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    const activeIcon = computed(() => {
      const current = settings.value;
      const darkIcon = String(current.iconDark || '').trim();
      if (mode.value === 'dark' && darkIcon) return darkIcon;
      return String(current.icon || '').trim();
    });

    const compare = computed(() =>
      resolveStatCompare(
        settings.value.compare,
        settings.value.compareSuffix == null ? '%' : settings.value.compareSuffix,
      ),
    );
    const showCompare = computed(() => {
      const current = settings.value;
      const raw = current.compare;
      const text = current.compareText;
      return Boolean(
        (raw !== undefined && raw !== null && String(raw).trim() !== '') ||
        (text !== undefined && text !== null && String(text).trim() !== ''),
      );
    });
    const alignCenter = computed(() => settings.value.align === 'center');
    const iconTop = computed(() => settings.value.iconPosition === 'top');
    const labelBottom = computed(() => settings.value.labelPosition === 'bottom');
    const iconSize = computed(() => cssSize(settings.value.iconSize) || '40px');

    const labelStyle = computed(() => {
      const color = String(settings.value.labelColor || '').trim();
      return color ? { color } : undefined;
    });
    const valueStyle = computed(() => {
      const color = String(settings.value.valueColor || '').trim();
      return color ? { color } : undefined;
    });

    const compareColor = computed(() => {
      if (compare.value.direction === 'up') return 'var(--danger-color)';
      if (compare.value.direction === 'down') return 'var(--success-color)';
      return 'var(--foreground-color-secondary)';
    });

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const icon = activeIcon.value;
      const label = String(current.label ?? '');
      const textAlign = alignCenter.value ? 'center' : 'left';
      const rootStyle: CSSProperties = {
        ...config?.style,
        flexDirection: iconTop.value ? 'column' : 'row',
        alignItems: iconTop.value ? (alignCenter.value ? 'center' : 'flex-start') : 'center',
        textAlign,
      };
      const textStyle: CSSProperties = {
        alignItems: alignCenter.value ? 'center' : 'flex-start',
        textAlign,
      };

      return (
        <div
          ref={(element: any) => {
            rootRef.value = element instanceof HTMLElement ? element : null;
            if (typeof componentRef === 'function') componentRef(element);
          }}
          class={rootCss}
          style={rootStyle}
          data-id={id}
          data-type={type}
        >
          {icon && !iconTop.value ? (
            <ValueIcon value={icon} width={iconSize.value} height={iconSize.value} alt="" />
          ) : null}
          <div class={textCss} style={textStyle}>
            {icon && iconTop.value ? (
              <ValueIcon value={icon} width={iconSize.value} height={iconSize.value} alt="" />
            ) : null}
            {label && !labelBottom.value ? (
              <span class={labelCss} style={labelStyle.value}>
                {label}
              </span>
            ) : null}
            <div class={valueRowCss}>
              <span class={valueCss} style={valueStyle.value}>
                {displayStatValue(current.value)}
              </span>
              {current.unit ? <span class={unitCss}>{String(current.unit)}</span> : null}
            </div>
            {label && labelBottom.value ? (
              <span class={labelCss} style={labelStyle.value}>
                {label}
              </span>
            ) : null}
            {showCompare.value ? (
              <div class={compareRowCss}>
                {current.compareText ? <span class={compareTextCss}>{String(current.compareText)}</span> : null}
                {compare.value.direction !== 'none' ? (
                  <span class={arrowCss} style={{ color: compareColor.value }}>
                    <svg width="12" height="12" viewBox="0 0 1024 1024" fill="currentColor" aria-hidden="true">
                      <path
                        d={compare.value.direction === 'up' ? 'M512 320 192 704h639.936z' : 'm192 384 320 384 320-384z'}
                      />
                    </svg>
                  </span>
                ) : null}
                <span class={compareValueCss} style={{ color: compareColor.value }}>
                  {compare.value.text}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      );
    };
  },
});
