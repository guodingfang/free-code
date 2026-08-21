import { defineComponent, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { css } from '@emotion/css';

const cardContainerCss = (props: any) => {
  const isGlass = props?.glassCard;
  return css({
    background: isGlass ? 'rgba(255, 255, 255, 0.08)' : 'var(--el-bg-color)',
    border: isGlass ? '1px solid var(--el-color-primary)' : '1px solid var(--el-border-color-light)',
    display: 'flex',
    flexDirection: 'column',
    ...(isGlass
      ? {
          backdropFilter: 'blur(10px)',
          padding: '20px',
        }
      : {}),
  });
};

const splitLineCss = css({
  display: 'flex',
  alignItems: 'center',
  '.after': {
    width: '46px',
    height: '1px',
    background: 'var(--el-color-primary)',
  },
  '.content': {
    flex: 1,
    height: '1px',
    backgroundColor: 'var(--el-border-color-light)',
  },
  '.before': {
    width: '14px',
    height: '2px',
    marginLeft: '4px',
  },
  '.before-1': {
    backgroundColor: '#d39156',
  },
  '.before-2': {
    backgroundColor: '#608fce',
  },
  '.before-3': {
    backgroundColor: '#81c4c5',
  },
});

const collapseBtnCss = css({
  marginLeft: 'auto',
  display: 'flex',
  alignItems: 'center',
  cursor: 'pointer',
  gap: '4px',
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
});

const iconCollapseCss = (collapsed: boolean) =>
  css({
    transition: 'transform 0.3s',
    transform: collapsed ? 'rotate(90deg)' : 'rotate(270deg)',
  });

const headerContentCss = css({
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  '.header-title': {
    flex: 1,
    maxWidth: '100%',
    fontWeight: 500,
  },
});

const headerCss = css({
  minHeight: '56px',
  padding: '0',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
});

const footerCss = css({
  minHeight: '56px',
  padding: '0',
  display: 'flex',
  alignItems: 'center',
  borderTop: '1px solid var(--el-border-color-light)',
});

const contentCss = (collapsed: boolean, maxHeight: string) =>
  css({
    flex: 1,
    transition: 'max-height 0.3s ease-in-out',
    overflow: 'hidden',
    maxHeight: collapsed ? '0px' : maxHeight,
  });

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const collapse = ref(false);
    const hideHr = ref(false);

    const handleCollapse = () => {
      collapse.value = !collapse.value;
      if (collapse.value) {
        setTimeout(() => {
          hideHr.value = true;
        }, 250);
      } else {
        hideHr.value = false;
      }
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const cardProps = (config?.props || {}) as Record<string, any>;

      // 头部显示条件：showHeader 开启，且有 title 或 header 插槽内容
      const showHeader = cardProps.showHeader !== false && (!!cardProps.title || !!slots.header);
      const showSplitLine = cardProps.showHeaderSplitLine && !hideHr.value;

      const containerStyle = {
        padding: cardProps.padding ?? '0',
        borderRadius: cardProps.borderRadius ?? '10px',
        borderWidth: cardProps.borderWidth ?? '1px',
        ...(config?.style || {}),
      };

      return (
        <div
          ref={componentRef}
          class={cardContainerCss(cardProps)}
          style={containerStyle}
          data-id={id}
          data-type={type}
        >
          {/* header 插槽 */}
          {cardProps.showSlotHeader && showHeader && (
            <div class={headerCss}>
              <div class={headerContentCss}>
                {slots.header ? slots.header() : <span class="header-title">{cardProps.title}</span>}
                {cardProps.allowCollapse && (
                  <div class={collapseBtnCss} onClick={handleCollapse}>
                    <span>{collapse.value ? '展开' : '收起'}</span>
                    <span class={iconCollapseCss(collapse.value)}>
                      <svg width="12" height="12" viewBox="0 0 1024 1024" fill="currentColor">
                        <path d="M384 192c0-8.188 3.125-16.375 9.375-22.625 12.5-12.5 32.75-12.5 45.25 0l320 320c12.5 12.5 12.5 32.75 0 45.25l-320 320c-12.5 12.5-32.75 12.5-45.25 0-12.5-12.5-12.5-32.75 0-45.25L690.75 512 393.375 214.625C387.125 208.375 384 200.188 384 192z" />
                      </svg>
                    </span>
                  </div>
                )}
              </div>
              {showSplitLine && (
                <div class={splitLineCss}>
                  <div class="after"></div>
                  <div class="content"></div>
                  <div class="before before-1"></div>
                  <div class="before before-2"></div>
                  <div class="before before-3"></div>
                </div>
              )}
            </div>
          )}
          <div class={contentCss(collapse.value, cardProps.maxContentHeight ?? '1000px')}>{slots?.default?.()}</div>
          {/* footer 插槽 */}
          {cardProps.showSlotFooter && slots.footer && <div class={footerCss}>{slots.footer()}</div>}
        </div>
      );
    };
  },
});
