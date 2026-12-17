import { defineComponent, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, containerFillStyle, useThemeMode, ValueIcon } from '../../Abstract';
import { isElementIconValue } from '@free-code/utils';
import { ElImage } from 'element-plus';

const iconBoxSize = (style: Record<string, any> | undefined): string => {
  const sizes = [style?.width, style?.height]
    .map((value) => String(value ?? '').trim())
    .map((value) =>
      /^\d+(\.\d+)?px$/.test(value) ? Number.parseFloat(value) : /^\d+(\.\d+)?$/.test(value) ? Number(value) : NaN,
    )
    .filter((value) => Number.isFinite(value));
  return sizes.length ? `${Math.min(...sizes)}px` : '100%';
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const rootRef = ref<HTMLElement | null>(null);
    const mode = useThemeMode(rootRef);

    return () => {
      const { id, type, componentRef, config } = props;
      const current = (config?.props || {}) as Record<string, any>;
      const { src, darkSrc, ...imageProps } = current;
      const dark = String(darkSrc || '').trim();
      const activeSrc = mode.value === 'dark' && dark ? dark : src;
      const fill = containerFillStyle(config?.style);

      return (
        <div
          ref={(element: any) => {
            rootRef.value = element instanceof HTMLElement ? element : null;
            if (typeof componentRef === 'function') componentRef(element);
          }}
          style={config?.style}
          data-id={id}
          data-type={type}
        >
          {isElementIconValue(activeSrc) ? (
            <div
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}
            >
              <ValueIcon
                value={String(activeSrc)}
                width={iconBoxSize(config?.style)}
                height={iconBoxSize(config?.style)}
                fit={current.fit}
                alt={String(current.alt || '')}
              />
            </div>
          ) : (
            <ElImage {...imageProps} src={activeSrc} style={fill} />
          )}
        </div>
      );
    };
  },
});
