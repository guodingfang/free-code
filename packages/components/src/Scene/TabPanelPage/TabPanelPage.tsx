import { defineComponent, ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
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

const tabPanelPageCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

const headerCss = css({
  flexShrink: 0,
});

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots, expose }) {
    const pageProps = computed(() => (props.config?.props || {}) as Record<string, any>);

    const tabPanelPageRef = ref<HTMLDivElement>();
    const headerRef = ref<HTMLDivElement>();
    const headerHeight = ref(0);

    const autoContentHeight = computed(() => pageProps.value.autoContentHeight !== false);
    const showHeader = computed(
      () => pageProps.value.showHeader !== false && (!!pageProps.value.title || !!slots.header),
    );
    const showSlotHeader = computed(() => pageProps.value.showSlotHeader !== false);

    const contentHeight = computed(() => {
      if (autoContentHeight.value) {
        return 'auto';
      }
      const headerOffset = showHeader.value ? headerHeight.value + 10 : 0;
      return `calc(100vh - 90px - 20px - ${headerOffset}px - var(--app-container-padding) - var(--app-container-padding) - var(--app-tabs-header-height))`;
    });

    const contentStyle = computed(() => ({
      height: contentHeight.value,
    }));

    let headerObserver: ResizeObserver | null = null;
    let containerObserver: ResizeObserver | null = null;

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

    const setupContainerObserver = () => {
      if (tabPanelPageRef.value) {
        containerObserver = new ResizeObserver(
          debounce(() => {
            // container resize triggers re-render via reactive dependency
          }, 300),
        );
        containerObserver.observe(tabPanelPageRef.value);
      }
    };

    const cleanupObservers = () => {
      if (headerObserver) {
        headerObserver.disconnect();
        headerObserver = null;
      }
      if (containerObserver) {
        containerObserver.disconnect();
        containerObserver = null;
      }
    };

    onMounted(() => {
      calcContentHeight();
      setupHeaderObserver();
      setupContainerObserver();
    });

    onUnmounted(() => {
      cleanupObservers();
    });

    expose({
      getContentHeight: () => contentHeight.value,
    });

    return () => {
      const { id, type } = props;
      return (
        <div ref={tabPanelPageRef} class={tabPanelPageCss} data-id={id} data-type={type}>
          {showSlotHeader.value && showHeader.value && (
            <div ref={headerRef} class={headerCss}>
              {slots.header ? slots.header() : <span>{pageProps.value.title}</span>}
            </div>
          )}
          <ElScrollbar style={contentStyle.value}>
            <div style={{ height: contentHeight.value }}>{slots?.default?.()}</div>
          </ElScrollbar>
        </div>
      );
    };
  },
});
