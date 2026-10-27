import { computed, nextTick, ref } from 'vue';
import { useResizeObserver } from '@vueuse/core';
import { debounce } from '../../utils';

/**
 * 自适应高度：记录内容区与底部插槽高度。
 * autoHeight 时 vxe 的 maxHeight 取内容区高度，footer 变化时重算。
 */
export const useGridLayout = () => {
  const gridContentRef = ref<HTMLDivElement>();
  const gridFooterRef = ref<HTMLDivElement>();

  const footerHeight = ref(0);
  const gridContentHeight = ref(0);

  const handleResize = debounce(() => {
    gridContentHeight.value = gridContentRef.value?.clientHeight || 0;
  }, 300);

  useResizeObserver(gridContentRef, () => {
    handleResize();
  });

  const contentStyle = computed(() => {
    return {
      maxHeight: `calc(100% - ${footerHeight.value || 0}px)`,
      height: 'auto',
    };
  });

  async function calcContentHeight() {
    await nextTick();
    footerHeight.value = gridFooterRef.value?.offsetHeight || 0;
  }

  useResizeObserver(gridFooterRef, () => {
    if (gridFooterRef.value?.offsetHeight !== footerHeight.value) {
      calcContentHeight();
    }
  });

  return { gridContentRef, gridFooterRef, gridContentHeight, contentStyle };
};
