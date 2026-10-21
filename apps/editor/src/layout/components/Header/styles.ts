import { css } from '@emotion/css';

/** 顶栏外壳：三段式布局（页面身份 / 页面统计 / 操作区） */
export const headerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '16px',
  height: '64px',
  padding: '0 20px 0 0',
  boxSizing: 'border-box',
  background: 'var(--background-color-white)',
  // 下边框原先由 layout/editor.tsx 通过 class 透传（cs.bbw_pt1 + borderColor），
  // Header 改成多根节点后接不到透传属性，这里由组件自己带上
  borderBottom: '1px solid var(--el-border-color-light)',
});

/** 操作组之间的竖直分隔线 */
export const dividerClass = css({
  width: '1px',
  height: '20px',
  margin: '0 4px',
  background: 'var(--border-color-light)',
});

/** 纯图标入口（主题设置）：与按钮同高，hover 才铺底色 */
export const iconButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '32px',
  height: '32px',
  padding: 0,
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  fontFamily: 'inherit',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', color: 'var(--foreground-color)' },
  '&:focus-visible': { outline: '2px solid var(--el-color-primary-light-5)', outlineOffset: '2px' },
});
