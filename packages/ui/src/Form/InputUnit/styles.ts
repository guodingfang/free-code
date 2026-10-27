import { css } from '@emotion/css';

/** Token 模式下「Token 选择 + 单位选择」并排 */
export const tokenRowClass = css({ display: 'flex', width: '100%', gap: '4px' });
export const tokenUnitSelectClass = css({ width: '72px', flexShrink: 0 });
export const unitAppendSelectClass = css({
  width: '72px',
  '.el-select__wrapper': {
    padding: '4px',
    fontSize: '14px',
  },
  '.el-select__selected-item': {
    textAlign: 'center',
  },
});
