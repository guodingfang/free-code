import { onBeforeUnmount, ref, type Ref } from 'vue';
import type { StyleSetMode } from '@free-code/types';

function readRootMode(): StyleSetMode {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/** 父级未指定 mode 时，跟随 html.dark（admin/editor 的既有明暗切换） */
export function useRootModeFallback(): Ref<StyleSetMode> {
  const rootMode = ref<StyleSetMode>(readRootMode());
  let observer: MutationObserver | null = null;
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => {
      rootMode.value = readRootMode();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  onBeforeUnmount(() => observer?.disconnect());
  return rootMode;
}
