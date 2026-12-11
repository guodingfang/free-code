import { defineComponent, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElTabs } from 'element-plus';
import { css } from '@emotion/css';

type IndicatorStyle = 'default' | 'gradient' | 'line' | 'none';

/** 指示条皮肤：只在用户显式选择渐变 / 线条 / 隐藏时注入，默认不改变 Element Plus 原生外观 */
const enhancedIndicatorCss = (indicatorStyle: IndicatorStyle) => ({
  '.el-tabs__item.is-active': {
    color: 'var(--foreground-color-emphasis)',
    fontWeight: 600,
  },
  '.el-tabs__active-bar': {
    height: '2.5px',
    borderRadius: 'var(--border-radius-full)',
    background:
      'linear-gradient(90deg, color-mix(in srgb, var(--primary-color) 55%, transparent), var(--primary-color))',
    boxShadow: '0 0 10px color-mix(in srgb, var(--primary-color) 45%, transparent)',
    transition:
      'transform var(--transition-duration-slow) var(--transition-easing), width var(--transition-duration-slow) var(--transition-easing)',
    willChange: 'transform, width',
  },
  '&[data-indicator="line"] .el-tabs__active-bar': {
    height: '2px',
    background: 'var(--primary-color)',
    boxShadow: 'none',
  },
  '&[data-indicator="none"] .el-tabs__active-bar': {
    display: 'none',
  },
  '@media (prefers-reduced-motion: reduce)': {
    '.el-tabs__active-bar': {
      transition: 'none',
    },
  },
});

const TabsCss = (indicatorStyle: IndicatorStyle) =>
  css({
    '.el-tabs__header': {
      marginBottom: '0',
      background: 'var(--background-color)',
    },
    '.el-tabs__item': {
      margin: '0 20px',
      padding: '0',
      // 与原系统 fx-page-tabs 一致：页签 56px 高、16px 字号
      height: '56px',
      lineHeight: '56px',
      fontSize: 'var(--font-size-lg)',
    },
    '.el-tabs__header.is-left': {
      marginRight: 0,
    },
    '.el-tabs__header.is-right': {
      marginLeft: 0,
    },
    '.el-tabs__header.is-bottom': {
      marginTop: 0,
    },
    ...(indicatorStyle === 'default' ? {} : enhancedIndicatorCss(indicatorStyle)),
  });

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const activeName = ref('');
    // 面板改了「初始值」要立即切过去，不能只认首次挂载
    watch(
      () => props.config?.props?.defaultActiveKey,
      (value) => {
        activeName.value = value || '';
      },
      { immediate: true },
    );
    return () => {
      const { id, type, config } = props;
      const configProps: any = { ...(config?.props || {}) };
      const rawIndicator = configProps.indicatorStyle;
      const indicatorStyle: IndicatorStyle =
        rawIndicator === 'gradient' || rawIndicator === 'line' || rawIndicator === 'none' ? rawIndicator : 'default';
      // 存量页面存的是旧键 tab-position，新面板写 tabPosition
      const tabPosition = configProps.tabPosition ?? configProps['tab-position'] ?? 'top';
      delete configProps.tabPosition;
      delete configProps['tab-position'];
      delete configProps.defaultActiveKey;
      delete configProps.indicatorStyle;
      return (
        <ElTabs
          class={TabsCss(indicatorStyle)}
          data-indicator={indicatorStyle === 'default' ? undefined : indicatorStyle}
          v-model={activeName.value}
          {...configProps}
          tabPosition={tabPosition}
          style={config?.style}
          data-id={id}
          data-type={type}
        >
          {slots?.default?.()}
        </ElTabs>
      );
    };
  },
});
