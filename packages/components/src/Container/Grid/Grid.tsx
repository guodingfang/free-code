import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { css } from '@emotion/css';

const GridCss = (props: any) => {
  return css({
    display: 'grid',
    gridTemplateColumns: props?.columns || 'repeat(3, 1fr)',
    gridTemplateRows: props?.rows || 'auto',
    gap: props?.gap != null ? `${props.gap}px` : undefined,
    rowGap: props?.rowGap != null ? `${props.rowGap}px` : undefined,
    columnGap: props?.columnGap != null ? `${props.columnGap}px` : undefined,
    justifyItems: props?.justifyItems || 'stretch',
    alignItems: props?.alignItems || 'stretch',
    justifyContent: props?.justifyContent || 'start',
    alignContent: props?.alignContent || 'start',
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
        <div ref={componentRef} class={GridCss(config.props)} style={config?.style} data-id={id} data-type={type}>
          {slots?.default?.()}
        </div>
      );
    };
  },
});
