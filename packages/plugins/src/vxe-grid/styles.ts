import { css, keyframes } from '@emotion/css';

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

/** 加载环动画：vxe 默认的字体图标弹跳在表格上观感太重 */
const loadingSpin = keyframes({
  from: { transform: 'rotate(0deg)' },
  to: { transform: 'rotate(360deg)' },
});

const loadingFadeIn = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/**
 * 加载态内容：自带旋转环 + 文案。不用 vxe 默认内容——它依赖图标字体和 i18n，
 * admin 未注册时只剩一片没有提示的遮罩。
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

const rowEnter = keyframes({
  from: { opacity: 0, transform: 'translateY(6px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});

/** 行入场只在前 12 行做错峰，更多行共享最后一档延迟，避免长表格等待过久 */
const rowEnterSelectors = {
  '&.table-rows--enter .vxe-body--row': {
    animation: `${rowEnter} 360ms var(--transition-easing) both`,
  },
  ...Object.fromEntries(
    Array.from({ length: 12 }, (_, index) => [
      `&.table-rows--enter .vxe-body--row:nth-child(${index + 1})`,
      { animationDelay: `${index * 35}ms` },
    ]),
  ),
};

const skeletonShimmer = keyframes({
  '0%': { backgroundPosition: '100% 50%' },
  '100%': { backgroundPosition: '0 50%' },
});

const skeletonBar = {
  height: '10px',
  borderRadius: 'var(--border-radius-sm)',
  background:
    'linear-gradient(90deg, var(--background-color-hover) 25%, var(--background-color-subtle) 37%, var(--background-color-hover) 63%)',
  backgroundSize: '400% 100%',
  animation: `${skeletonShimmer} 1.4s ease-in-out infinite`,
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
};

const skeletonRowBase = {
  display: 'flex',
  alignItems: 'center',
  gap: '16px',
  padding: '0 12px',
  boxSizing: 'border-box' as const,
  flexShrink: 0,
};

/**
 * 骨架屏只覆盖数据区，表头交给 vxe 的真表头（高度 / 底色 / 标题天然一致）；
 * 显示期间 vxe 的 loading 遮罩是关闭的，避免遮罩压暗表头。
 */
export const skeletonOverlayCss = css({
  position: 'absolute',
  inset: 0,
  zIndex: 2,
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--background-color)',
  overflow: 'hidden',
});

export const skeletonBodyCss = css({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

export const skeletonBodyRowCss = css({
  ...skeletonRowBase,
});

export const skeletonCellCss = css(skeletonBar);

export const containerCss = css({
  width: '100%',
  height: '100%',
  position: 'relative',
  ...rowEnterSelectors,
  /** 骨架屏期间表格不是「没有数据」而是「还在加载」：vxe 的空表占位会压在骨架上，必须藏掉 */
  '&.table-skeleton--active': {
    '.vxe-table--empty-placeholder, .vxe-table--empty-block': {
      display: 'none',
    },
  },
  '@media (prefers-reduced-motion: reduce)': {
    '&.table-rows--enter .vxe-body--row': {
      animation: 'none',
    },
  },
  '.table-grid': {
    height: '100%',
    '.vxe-header--row': {
      '.vxe-cell': {
        // 原系统表头：15px 纵向内边距 + 16px 字号（取 --font-size-lg，随样式集变）
        minHeight: '50px !important',
        display: 'flex',
        alignItems: 'center',
        fontSize: 'var(--font-size-lg)',
      },
    },
    '.vxe-header--column': {
      '.vxe-cell': {
        color: 'var(--vxe-ui-table-header-font-color)',
      },
    },
    /* 悬浮高亮与首列光带都从主题色派生，不写死颜色 */
    '.vxe-body--row.row--hover > .vxe-body--column': {
      backgroundColor: 'color-mix(in srgb, var(--primary-color) 6%, transparent)',
    },
    '.vxe-body--row.row--hover > .vxe-body--column:first-child': {
      boxShadow: 'inset 2px 0 0 var(--primary-color)',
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

    /** 加载遮罩：取当前作用域表面（72%）+ 毛玻璃，代替 vxe 默认黑罩；内容由 loading 插槽提供。 */
    '.vxe-loading': {
      backgroundColor: 'color-mix(in srgb, var(--background-color) 72%, transparent)',
      backdropFilter: 'blur(2px)',
      '&.is--visible': {
        animation: `${loadingFadeIn} 0.18s ease-out`,
      },
    },

    /**
     * 没注册 VxeLoading 时 vxe 会退化渲染：这里补居中与淡入，背景由 is--loading::before 提供。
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
