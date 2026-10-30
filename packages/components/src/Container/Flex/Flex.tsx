import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { css } from '@emotion/css';

const FlexCss = (props: any) => {
  const gap = props?.gap;
  return css({
    display: 'flex',
    flexDirection: props?.vertical ? 'column' : 'row',
    flexWrap: props?.wrap || 'nowrap',
    justifyContent: props?.justify || 'flex-start',
    alignItems: props?.align || 'start',
    // 存量页面的 gap 可能是带单位的字符串，新面板写数字；两种都要落成合法 CSS
    gap: typeof gap === 'number' ? `${gap}px` : gap || 0,
  });
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} class={FlexCss(config.props)} style={config?.style} data-id={id} data-type={type}>
          {slots?.default?.()}
        </div>
      );
    };
  },
});
