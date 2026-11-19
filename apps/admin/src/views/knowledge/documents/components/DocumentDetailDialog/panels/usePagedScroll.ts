import { ref, watch, type Ref } from 'vue';

/**
 * 列表分页/换条数后把面板内部滚动区拉回顶部。
 * 面板自己滚（`panelScrollClass`）时，父级 `scrollToTop` 够不到它 —— 不重置的话
 * 翻到第 2 页仍停在原来的滚动位置，看到的是新一页的中间。
 */
export function usePagedScroll(page: () => number, pageSize: () => number): Ref<HTMLElement | undefined> {
  const scrollRef = ref<HTMLElement>();
  watch([page, pageSize], () => scrollRef.value?.scrollTo({ top: 0 }));
  return scrollRef;
}
