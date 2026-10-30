import { css } from '@emotion/css';

/**
 * 输入框 + 单位下拉合成一个控件：外层统一画边框与圆角，内部用一条分隔线分两段。
 * 高度固定 32px，与面板里其它控件同高，不会把一行撑高。
 */
export const unitRowClass = css({
  display: 'flex',
  alignItems: 'stretch',
  width: '100%',
  height: '32px',
  border: '1px solid var(--el-border-color)',
  borderRadius: 'var(--border-radius-sm)',
  background: 'var(--el-bg-color)',
  overflow: 'hidden',
  transition: 'border-color 0.15s',
  '&:hover': { borderColor: 'var(--el-border-color-hover)' },
  '&:focus-within': { borderColor: 'var(--el-color-primary)' },
});

/** 左段：输入框 / Token 下拉去掉自带边框，边框由外层容器画 */
export const unitInputClass = css({
  flex: 1,
  minWidth: 0,
  '.el-input__wrapper, .el-select__wrapper': {
    height: '100%',
    minHeight: 0,
    boxShadow: 'none',
    background: 'transparent',
  },
  '.el-input__wrapper.is-focus, .el-select__wrapper.is-focused': { boxShadow: 'none' },
  '.el-input__wrapper': { padding: '0 8px' },
});

/**
 * 右段：单位下拉，浅底 + 左侧分隔线，宽度固定（选项含「原始」「Token」，58px 不省略）
 * 数值模式与 Token 模式共用，切模式时只有左段内容变。
 */
export const unitSelectClass = css({
  width: '58px',
  flexShrink: 0,
  borderLeft: '1px solid var(--el-border-color)',
  '.el-select__wrapper': {
    height: '100%',
    minHeight: 0,
    padding: '0 4px',
    fontSize: '12px',
    boxShadow: 'none',
    borderRadius: 0,
    background: 'var(--el-fill-color-light)',
  },
  '.el-select__selected-item': { textAlign: 'center' },
  '.el-select__caret': { fontSize: '10px', marginLeft: '1px' },
});
