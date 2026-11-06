import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElEmpty } from 'element-plus';
import { BaseComponent } from '../../Abstract';

const normalizeUrl = (url: unknown): string => (typeof url === 'string' ? url.trim() : '');

const resolveHeight = (height: unknown): number => {
  const value = Number(height);
  return Number.isFinite(value) && value > 0 ? value : 480;
};

/** IFrame：内嵌外部页面；地址留空时给出占位，避免画布上出现一块空白 */
export default defineComponent<ComponentType & { componentRef: any; onLoad?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onLoad: Function },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      const current = (config?.props || {}) as Record<string, any>;
      const url = normalizeUrl(current.url);
      const height = resolveHeight(current.height);

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {url ? (
            <iframe
              src={url}
              title={current.title || '内嵌页面'}
              style={{
                display: 'block',
                width: '100%',
                height: `${height}px`,
                border: current.border === false ? 'none' : '1px solid var(--border-color-light)',
                borderRadius: current.border === false ? '0' : '6px',
                background: 'var(--background-color)',
              }}
              sandbox={current.sandbox || undefined}
              allowfullscreen={current.allowFullscreen !== false}
              loading="lazy"
              onLoad={() => props.onLoad?.()}
            />
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '160px',
                border: '1px dashed var(--border-color-light)',
                borderRadius: '6px',
              }}
            >
              <ElEmpty description="请配置内嵌页面地址" imageSize={60} />
            </div>
          )}
        </div>
      );
    };
  },
});
