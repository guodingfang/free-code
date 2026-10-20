import { computed, defineComponent, nextTick, ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

const pageContainerClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  height: '100%',
  minHeight: 0,
  overflow: 'hidden',
  '.el-scrollbar__bar': {
    zIndex: 10000,
  },
});

/**
 * autoContentHeight 下的滚动区：容器是 flex column，header 按自身高度占位，
 * 滚动区 flex 吃掉剩余高度（gap 也由 flex 自动扣除），不需要 JS 测量。
 * 再把滚动区内容撑满：内容不足一屏时 page-content 占满可视区，超出时自然滚动。
 *
 * view 必须用 `height: 100%` 给出确定高度，不能用 `min-height: 100%`：
 * min-height 只设下限，实际高度仍由内容决定（属于「不确定高度」），
 * 下游的 `height: 100%` / flex 派生高度就无法解析出具体像素 ——
 * vxe 的 `height="auto"` 依赖父元素计算高度，拿不到就会退化成表格内容高度、撑不满。
 * 内容真正超高时（内容的最小高度大于容器）超出部分仍由外层 wrap 滚动。
 */
const autoHeightScrollbarClass = css({
  flex: '1 1 0',
  minHeight: 0,
  '& .el-scrollbar__view': {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  '& .page-content': {
    flex: '1 1 auto',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
  },
});

const pageHeaderClass = css({
  flexShrink: 0,
});

/**
 * 页面容器：可选 header 插槽 + 自适应内容滚动区。
 * - autoContentHeight 为 true 时（默认）内容区自动撑满容器剩余高度：
 *   header 按自身高度占位，减去 header 与间距后剩下的就是 page-content 的高度；
 *   内容超过一屏时照常滚动
 * - autoContentHeight 为 false 时按 100vh 减去固定头部/间距计算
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
        ? '100%'
        : `calc(100vh - 90px - 20px - ${slots['header'] ? headerHeight.value + 10 : 0}px)`,
    );

    /** auto 模式下高度交给 flex，不写死行内高度，否则会盖掉 flex 撑开的效果 */
    const scrollbarStyle = computed(() => (props.autoContentHeight ? undefined : { height: pageHeight.value }));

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
        {slots.header ? (
          <div ref={headerRef} class={pageHeaderClass}>
            {slots.header!()}
          </div>
        ) : null}
        <ElScrollbar
          class={props.autoContentHeight ? autoHeightScrollbarClass : undefined}
          style={scrollbarStyle.value}
        >
          <div class="page-content">{slots.default?.({ height: pageHeight.value })}</div>
        </ElScrollbar>
      </div>
    );
  },
});
