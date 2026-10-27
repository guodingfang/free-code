import { defineComponent, ref, onMounted, onUnmounted, nextTick } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { css } from '@emotion/css';
import { ElScrollbar } from 'element-plus';

function debounce(callback: () => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(callback, delay);
  };
}

const pageContainerCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  height: '100%',
  overflow: 'hidden',
  '.el-scrollbar__bar': {
    zIndex: 10000,
  },
});

const headerCss = css({
  flexShrink: 0,
});

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const headerRef = ref<HTMLDivElement>();
    const headerHeight = ref(0);

    let headerObserver: ResizeObserver | null = null;

    const calcContentHeight = async () => {
      await nextTick();
      if (headerRef.value) {
        headerHeight.value = headerRef.value.offsetHeight || 0;
      }
    };

    const setupHeaderObserver = () => {
      if (headerRef.value) {
        headerObserver = new ResizeObserver(
          debounce(() => {
            if (headerRef.value && headerRef.value.offsetHeight !== headerHeight.value) {
              calcContentHeight();
            }
          }, 300),
        );
        headerObserver.observe(headerRef.value);
      }
    };

    const cleanupHeaderObserver = () => {
      if (headerObserver) {
        headerObserver.disconnect();
        headerObserver = null;
      }
    };

    onMounted(() => {
      calcContentHeight();
      setupHeaderObserver();
    });

    onUnmounted(() => {
      cleanupHeaderObserver();
    });

    return () => {
      const { id, type, componentRef, config } = props;
      const pageProps = (config?.props || {}) as Record<string, any>;

      const autoContentHeight = pageProps.autoContentHeight !== false;
      const showHeader = pageProps.showHeader !== false && (!!pageProps.title || !!slots.header);
      const showSlotHeader = pageProps.showSlotHeader !== false;

      const pageStyle = autoContentHeight
        ? { height: 'auto' }
        : {
            height: `calc(100vh - 90px - 20px - ${showHeader ? headerHeight.value + 10 : 0}px)`,
          };

      return (
        <div ref={componentRef} class={pageContainerCss} style={config?.style} data-id={id} data-type={type}>
          {showSlotHeader && showHeader && (
            <div ref={headerRef} class={headerCss}>
              {slots.header ? slots.header() : <span>{pageProps.title}</span>}
            </div>
          )}
          <ElScrollbar style={pageStyle}>
            <div class="page-content">{slots?.default?.()}</div>
          </ElScrollbar>
        </div>
      );
    };
  },
});
