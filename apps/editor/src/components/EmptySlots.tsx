import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

export default (props: { placeholder?: string }) => (
  <div
    class={css(cs.wid_100, cs.hei_100, cs.flex, cs.flex_1, cs.center, cs.fs_14, cs.bw_pt1, cs.bc_Grey, cs.co_Grey2, {
      minHeight: '100px',
    })}
  >
    {props.placeholder || '拖拽组件到这里'}
  </div>
);
