import { computed, defineComponent, nextTick, ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { debounce } from 'lodash-es';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

const tabPanelPageClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

/**
 * 页签面板页容器：配合 Tab 页签使用，内容区高度按视口减去头部/页签/间距计算。
 * - autoContentHeight 为 true 时内容高度自适应（默认）
 * - 暴露 getContentHeight() 供父级（如页签容器）获取当前内容区高度
 */
export const TabPanelPage = defineComponent({
  name: 'TabPanelPage',
  props: {
    autoContentHeight: { type: Boolean, default: true },
  },
  setup(props, { slots, expose }) {
    const headerHeight = ref(0);
    const tabPanelPageRef = ref<HTMLDivElement | null>(null);
    const headerRef = ref<HTMLDivElement | null>(null);

    // 原 demo 从微应用宿主 #microApp_energy 取容器高度；此变量仅占位，保留以便宿主环境接入
    const tabPanelPageContainerHeight = ref(
      typeof document !== 'undefined' ? document.querySelector('#microApp_energy')?.clientHeight || 0 : 0,
    );

    const handleResize = debounce(() => {
      tabPanelPageContainerHeight.value =
        typeof document !== 'undefined' ? document.querySelector('#microApp_energy')?.clientHeight || 0 : 0;
    }, 300);

    useResizeObserver(tabPanelPageRef, () => {
      handleResize();
    });

    const contentHeight = computed(() =>
      props.autoContentHeight
        ? 'auto'
        : `calc(100vh - 90px - 20px - ${slots['header'] ? headerHeight.value + 10 : 0}px - var(--app-container-padding) - var(--app-container-padding) - var(--app-tabs-header-height))`,
    );

    const contentStyle = computed(() => ({
      height: contentHeight.value,
    }));

    async function calcContentHeight() {
      await nextTick();
      headerHeight.value = headerRef.value?.offsetHeight || 0;
    }

    useResizeObserver(headerRef, () => {
      if (headerRef.value?.offsetHeight !== headerHeight.value) {
        calcContentHeight();
      }
    });

    expose({
      getContentHeight: () => contentHeight.value,
    });

    return () => (
      <div class={tabPanelPageClass} ref={tabPanelPageRef}>
        {slots.header ? <div ref={headerRef}>{slots.header!()}</div> : null}
        <ElScrollbar style={contentStyle.value}>
          <div style={{ height: contentHeight.value }}>{slots.default?.()}</div>
        </ElScrollbar>
      </div>
    );
  },
});
