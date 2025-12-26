import { defineComponent } from 'vue';
import type { ComponentType } from '@/packages/types';
import { BaseComponent } from '@/packages/Abstract';
import { css } from '@emotion/css';

const FlexCss = (props: any) => {
  return css({
    display: 'flex',
    flexDirection: props?.vertical ? 'column' : 'row',
    flexWrap: props?.wrap || 'wrap',
    justifyContent: props?.justify || 'flex-start',
    alignItems: props?.align || 'start',
    gap: props?.gap ? `${props?.gap}px` : 0,
  });
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef, config } = props;
    return () => (
      <div ref={componentRef} class={FlexCss(config.props)} style={config?.style} data-id={id} data-type={type}>
        {slots?.default?.()}
      </div>
    );
  },
});
