import { css, keyframes } from '@emotion/css';

// ---- VxeGridWrap 外壳 ----

export const wrapCss = css({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

export const headerCss = css({
  minHeight: '36px',
  paddingBottom: '12px',
  display: 'flex',
  alignItems: 'center',
});

export const bodyCss = css({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

export const contentCss = css({
  flex: 1,
  overflow: 'auto',
});

export const footerCss = css({
  minHeight: '56px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  paddingTop: '8px',
  boxSizing: 'content-box',
});

// dot 状态指示器样式
export const dotCss = css({
  '.dot': {
    position: 'relative',
    display: 'inline-block',
    lineHeight: '32px',
    paddingLeft: '14px',
    '&::before': {
      position: 'absolute',
      content: '""',
      boxSizing: 'border-box',
      borderRadius: '50%',
      top: '12px',
      left: '0px',
      width: '8px',
      height: '8px',
    },
    '&.dot-blue': {
      color: 'var(--primary-color)',
      '&::before': { backgroundColor: 'var(--primary-color)' },
    },
    '&.dot-orange': {
      '&::before': { backgroundColor: 'var(--warning-color)' },
    },
    '&.dot-gray': {
      color: 'var(--foreground-color-secondary)',
      '&::before': { backgroundColor: 'var(--foreground-color-secondary)' },
    },
    '&.dot-red': {
      color: 'var(--danger-color)',
      '&::before': { backgroundColor: 'var(--danger-color)' },
    },
    '&.dot-green': {
      color: '#4da79f',
      '&::before': { backgroundColor: '#4da79f' },
    },
  },
});

// ---- TableGrid 外壳 / 加载态 ----

/** 加载环旋转 / 遮罩淡入：vxe 默认的字体图标弹跳在表格上观感太重 */
const loadingSpin = keyframes({
  from: { transform: 'rotate(0deg)' },
  to: { transform: 'rotate(360deg)' },
});

const loadingFadeIn = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/**
 * 加载态内容：自带的旋转环 + 文案。
 * 不用 vxe 的默认加载内容 —— 它依赖图标字体和 i18n 注册，admin 没注册时
 * 只剩一个遮罩（图标字形为空、文案为空），看起来就是「黑幕，没有提示」。
 */
export const loadingContentCss = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
});

export const loadingRingCss = css({
  width: '22px',
  height: '22px',
  border: '2px solid color-mix(in srgb, var(--primary-color) 18%, transparent)',
  borderTopColor: 'var(--primary-color)',
  borderRadius: '50%',
  animation: `${loadingSpin} 0.75s linear infinite`,
});

export const loadingTextCss = css({
  fontSize: '12px',
  lineHeight: '16px',
  letterSpacing: '0.04em',
  color: 'var(--foreground-color-secondary)',
});

// ---- TableGrid 空数据占位 ----

export const emptyCss = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '28px 0',
  color: 'var(--foreground-color-secondary)',
});

export const emptyIconCss = css({
  opacity: 0.5,
});

export const emptyTextCss = css({
  fontSize: '12px',
  lineHeight: '16px',
});

export const containerCss = css({
  width: '100%',
  height: '100%',
  '.table-grid': {
    height: '100%',
    '.vxe-header--row': {
      '.vxe-cell': {
        minHeight: '36px !important',
      },
    },
    '.vxe-cell--checkbox .vxe-checkbox--icon.vxe-table-icon-checkbox-unchecked': {
      position: 'relative',
      '&::before': {
        opacity: 0,
      },
      '&::after': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: 0,
        width: '16px',
        height: '16px',
        border: '1px solid var(--el-border-color-light)',
        borderRadius: '4px',
      },
      '&:hover::after': {
        borderColor: 'var(--el-color-primary)',
      },
    },
    '::-webkit-scrollbar': {
      width: '8px',
      height: '8px',
    },
    '::-webkit-scrollbar-thumb': {
      borderRadius: '2px',
    },

    /**
     * 加载遮罩：取当前作用域的主题表面（72%）+ 毛玻璃，代替 vxe 默认的黑罩。
     * 内容由下方 `loading` 插槽提供，这里只管遮罩本身。
     */
    '.vxe-loading': {
      backgroundColor: 'color-mix(in srgb, var(--background-color) 72%, transparent)',
      backdropFilter: 'blur(2px)',
      '&.is--visible': {
        animation: `${loadingFadeIn} 0.18s ease-out`,
      },
    },

    /**
     * 没有注册 `VxeLoading` 组件时（本项目只引了 vxe 的样式），vxe 会把 loading 插槽
     * 渲染进这个退化容器：`display:block` 的全尺寸绝对定位壳，既没有居中也没有背景，
     * 内容会贴在左上角。背景此时由 `.vxe-grid.is--loading::before` 提供，
     * 这里只补居中与淡入，不再叠一层底色。
     */
    '.vxe-loading--custom-wrapper': {
      backdropFilter: 'blur(2px)',
      '&.is--visible': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: `${loadingFadeIn} 0.18s ease-out`,
      },
    },
  },
});
