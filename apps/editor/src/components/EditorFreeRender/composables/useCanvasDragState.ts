import { ref, watchEffect } from 'vue';
import { useDragLayer } from 'vue3-dnd';

/** 画布内是否有组件正在被拖动（来源不限，用于决定需要拖拽时才展示的追加区） */
export const canvasDragging = ref(false);

/** 在 EditorFreeRender 根组件调用一次，把 dnd 的全局拖拽状态同步到 `canvasDragging` */
export function useSyncCanvasDragging(): void {
  const dragging = useDragLayer((monitor) => monitor.isDragging());
  watchEffect(() => {
    canvasDragging.value = dragging.value;
  });
}
