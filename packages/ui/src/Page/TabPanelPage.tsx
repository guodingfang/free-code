import { computed, defineComponent, nextTick, ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { debounce } from 'lodash-es';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

const tabPanelPageClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  height: '100%',
  minHeight: 0,
});

/** 与 Page 一致，view 必须用确定高度，下游的 `height: 100%`（如 vxe 自动高度）才能解析 */
const autoScrollbarClass = css({
  flex: '1 1 0',
  minHeight: 0,
  '& .el-scrollbar__view': {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
});

const contentWrapperClass = css({
  flex: '1 1 auto',
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
});

export const TabPanelPage = defineComponent({
  name: 'TabPanelPage',
  props: {
    autoContentHeight: { type: Boolean, default: true },
  },
  setup(props, { slots, expose }) {
    const headerHeight = ref(0);
    const tabPanelPageRef = ref<HTMLDivElement | null>(null);
    const headerRef = ref<HTMLDivElement | null>(null);

    // 从微应用宿主 #microApp_energy 取容器高度；此为宿主接入占位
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

    /** auto 模式下高度交给 flex，不写死行内高度，否则会盖掉滚动区撑满的效果 */
    const scrollbarStyle = computed(() => (props.autoContentHeight ? undefined : { height: contentHeight.value }));
    const contentStyle = computed(() => (props.autoContentHeight ? undefined : { height: contentHeight.value }));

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
        <ElScrollbar class={props.autoContentHeight ? autoScrollbarClass : undefined} style={scrollbarStyle.value}>
          <div class={contentWrapperClass} style={contentStyle.value}>
            {slots.default?.()}
          </div>
        </ElScrollbar>
      </div>
    );
  },
});
