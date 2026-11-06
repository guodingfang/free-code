import { computed, defineComponent, onMounted, onUnmounted, ref } from 'vue';
import { useElementSize } from '@vueuse/core';
import { skeletonBodyCss, skeletonBodyRowCss, skeletonCellCss, skeletonOverlayCss } from '../../styles';

/** 与真实表格对齐：vxe medium 行高 44px */
const ROW_HEIGHT = 44;
const MAX_ROWS = 40;
/** 量到真表头之前的起步值，避免首帧从顶部铺过去盖住表头 */
const FALLBACK_HEADER_HEIGHT = 36;

interface SkeletonColumn {
  width?: number | string;
  minWidth?: number | string;
}

const px = (value: number | string | undefined): string | undefined => {
  if (typeof value === 'number') return value > 0 ? `${value}px` : undefined;
  if (typeof value === 'string' && /^\d+(\.\d+)?(px|%)$/.test(value.trim())) return value.trim();
  return undefined;
};

/** 骨架格按真实列宽分配空间，列宽为 auto 的列平分剩余宽度，看起来才像同一张表 */
const cellStyle = (column: SkeletonColumn) => {
  const width = px(column?.width);
  const minWidth = px(column?.minWidth);
  return {
    flex: width ? '0 0 auto' : '1 1 0%',
    width,
    minWidth,
  };
};

/**
 * 只铺数据区：表头沿用 vxe 渲染的真表头（高度、底色、列分隔、标题全都对得上），
 * 骨架从表头下沿开始，按容器实际高度铺满行数。
 */
export default defineComponent({
  name: 'GridTableSkeleton',
  props: {
    columns: { type: Array as () => SkeletonColumn[], default: () => [] },
    /** 测不到容器高度时的兜底行数 */
    rows: { type: Number, default: 6 },
  },
  setup(props) {
    const rootRef = ref<HTMLElement | null>(null);
    const { height } = useElementSize(rootRef);
    const headerOffset = ref(FALLBACK_HEADER_HEIGHT);

    const findHeaderElement = () =>
      rootRef.value?.parentElement?.querySelector<HTMLElement>('.vxe-table--header-wrapper') ?? null;

    /**
     * 编辑器画布带 transform 缩放时 getBoundingClientRect 是视觉像素，而 CSS top 要布局像素：
     * 直接拿 rect 差值会把表头量小，骨架覆盖层就压到表头上。用 rect/offset 的比值换回来。
     */
    const layoutScaleOf = (element: HTMLElement) => {
      const rectHeight = element.getBoundingClientRect().height;
      return rectHeight > 0 && element.offsetHeight > 0 ? rectHeight / element.offsetHeight : 1;
    };

    const measureHeader = () => {
      const container = rootRef.value?.parentElement;
      const headerElement = findHeaderElement();
      // 没渲染表头（showHeader: false）时骨架就该从顶部开始
      headerOffset.value =
        container && headerElement
          ? Math.round(
              (headerElement.getBoundingClientRect().bottom - container.getBoundingClientRect().top) /
                layoutScaleOf(container),
            )
          : 0;
    };

    // 表头高度会随主题密度/缩放变化，跟着量而不是写死常量
    let headerObserver: ResizeObserver | undefined;
    onMounted(() => {
      measureHeader();
      const headerElement = findHeaderElement();
      if (headerElement && typeof ResizeObserver !== 'undefined') {
        headerObserver = new ResizeObserver(measureHeader);
        headerObserver.observe(headerElement);
      }
    });
    onUnmounted(() => headerObserver?.disconnect());

    /**
     * 行数按覆盖层的实际高度算（覆盖层已从表头下沿开始）：向上取整让最后一行被裁掉半截，
     * 而不是在底部留一条空白，看起来才像同一张滚动中的表
     */
    const rowCount = computed(() => {
      if (!height.value) return props.rows;
      return Math.min(MAX_ROWS, Math.max(1, Math.ceil(height.value / ROW_HEIGHT)));
    });

    return () => {
      const columns = props.columns.length ? props.columns : [{}, {}, {}, {}];
      return (
        <div ref={rootRef} class={skeletonOverlayCss} style={{ top: `${headerOffset.value}px` }} aria-hidden="true">
          <div class={skeletonBodyCss}>
            {Array.from({ length: rowCount.value }, (_, rowIndex) => (
              <div key={rowIndex} class={skeletonBodyRowCss} style={{ height: `${ROW_HEIGHT}px` }}>
                {columns.map((column, columnIndex) => (
                  <span key={columnIndex} class={skeletonCellCss} style={cellStyle(column)} />
                ))}
              </div>
            ))}
          </div>
        </div>
      );
    };
  },
});
