import { ref, watch, onMounted, onUnmounted, type Ref } from 'vue';
import { useDark } from '@vueuse/core';
import echarts from './setup';

export function useECharts(getOption: () => any) {
  const containerRef: Ref<HTMLDivElement | null> = ref(null);
  const isDark = useDark();
  let instance: ReturnType<typeof echarts.init> | null = null;

  const initChart = () => {
    if (!containerRef.value) return;
    instance?.dispose();
    instance = echarts.init(containerRef.value, isDark.value ? 'dark' : undefined);
    instance.setOption(getOption());
  };

  onMounted(() => {
    initChart();
  });

  // 主题切换
  watch(isDark, () => {
    initChart();
    instance?.setOption(getOption());
  });

  // option 变化
  watch(getOption, (opt) => {
    instance?.setOption(opt, true);
  }, { deep: true });

  // 尺寸自适应
  let resizeObserver: ResizeObserver | null = null;
  watch(containerRef, (el) => {
    resizeObserver?.disconnect();
    if (el) {
      resizeObserver = new ResizeObserver(() => instance?.resize());
      resizeObserver.observe(el);
    }
  });

  onUnmounted(() => {
    resizeObserver?.disconnect();
    instance?.dispose();
  });

  return containerRef;
}
