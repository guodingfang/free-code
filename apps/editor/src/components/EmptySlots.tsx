import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

export default () => (
  <div
    class={css(cs.wid_100, cs.hei_100, cs.flex, cs.flex_1, cs.center, cs.fs_14, cs.bgc_Grey, cs.co_Grey2, {
      minHeight: '100px',
    })}
  >
    拖拽组件到这里
  </div>
);
