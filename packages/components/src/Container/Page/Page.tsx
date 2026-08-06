import { defineComponent, ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { css } from '@emotion/css';
import { ElScrollbar } from 'element-plus';

function debounce(fn: () => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(fn, delay);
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
    const { id, type, componentRef, config } = props;
    const pageProps = (config?.props || {}) as Record<string, any>;

    const headerRef = ref<HTMLDivElement>();
    const headerHeight = ref(0);

    const autoContentHeight = computed(() => pageProps.autoContentHeight !== false);
    const showHeader = computed(
      () => pageProps.showHeader !== false && (!!pageProps.title || !!slots.header),
    );
    const showSlotHeader = computed(() => pageProps.showSlotHeader !== false);

    const pageStyle = computed(() => {
      if (autoContentHeight.value) {
        return { height: 'auto' };
      }
      const headerOffset = showHeader.value ? headerHeight.value + 10 : 0;
      return {
        height: `calc(100vh - 90px - 20px - ${headerOffset}px)`,
      };
    });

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
          }, 300)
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

    return () => (
      <div ref={componentRef} class={pageContainerCss} style={config?.style} data-id={id} data-type={type}>
        {showSlotHeader.value && showHeader.value && (
          <div ref={headerRef} class={headerCss}>
            {slots.header ? slots.header() : <span>{pageProps.title}</span>}
          </div>
        )}
        <ElScrollbar style={pageStyle.value}>
          <div class="page-content">{slots?.default?.()}</div>
        </ElScrollbar>
      </div>
    );
  },
});