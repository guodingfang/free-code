import { computed, defineComponent, nextTick, ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

const pageContainerClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  height: '100%',
  overflow: 'hidden',
  '.el-scrollbar__bar': {
    zIndex: 10000,
  },
});

/**
 * 页面容器：可选 header 插槽 + 自适应内容滚动区。
 * - autoContentHeight 为 true 时内容区高度自适应；否则按 100vh 减去固定头部/间距计算
 * - 默认插槽为作用域插槽，可解构 { height } 拿到当前内容区高度
 */
export const Page = defineComponent({
  name: 'Page',
  props: {
    autoContentHeight: { type: Boolean, default: true },
  },
  setup(props, { slots }) {
    const headerRef = ref<HTMLDivElement | null>(null);
    const headerHeight = ref(0);

    const pageHeight = computed(() =>
      props.autoContentHeight
        ? 'auto'
        : `calc(100vh - 90px - 20px - ${slots['header'] ? headerHeight.value + 10 : 0}px)`,
    );

    const pageStyle = computed(() => ({
      height: pageHeight.value,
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

    return () => (
      <div class={pageContainerClass}>
        {slots.header ? <div ref={headerRef}>{slots.header!()}</div> : null}
        <ElScrollbar style={pageStyle.value}>
          <div class="page-content">{slots.default?.({ height: pageHeight.value })}</div>
        </ElScrollbar>
      </div>
    );
  },
});
