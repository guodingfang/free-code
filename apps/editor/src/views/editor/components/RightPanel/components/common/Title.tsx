import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

export const Title = ({ label, ...props }: { label?: string }) => {
  return (
    <h2 class={css(cs.fs_14, cs.bgc_Grey, cs.h_x8, cs.lh_x8, cs.pl_x4, cs.ma_x0, cs.mb_x2)} {...props}>
      {label}
    </h2>
  );
};
