import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';

function debounce(callback: () => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(callback, delay);
  };
}

interface ContentHeightOptions {
  pageProps: () => Record<string, any>;
  hasHeaderSlot: () => boolean;
}

/**
 * 内容区高度：自动高度时交给内容撑开；固定高度时按「视口 - 外壳 - 头部」计算。
 * 头部高度用 ResizeObserver 跟踪，容器 resize 也保留一个（防抖）监听以触发重算。
 */
export const useContentHeight = (options: ContentHeightOptions) => {
  const tabPanelPageRef = ref<HTMLDivElement>();
  const headerRef = ref<HTMLDivElement>();
  const headerHeight = ref(0);

  const autoContentHeight = computed(() => options.pageProps().autoContentHeight !== false);
  const showHeader = computed(
    () => options.pageProps().showHeader !== false && (!!options.pageProps().title || options.hasHeaderSlot()),
  );
  const showSlotHeader = computed(() => options.pageProps().showSlotHeader !== false);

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

  return { tabPanelPageRef, headerRef, contentHeight, contentStyle, showHeader, showSlotHeader };
};
