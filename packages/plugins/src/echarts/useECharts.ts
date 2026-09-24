import { ref, watch, onMounted, onUnmounted, shallowRef, type Ref } from 'vue';
import { useDark } from '@vueuse/core';
import { useResizeObserver } from '@vueuse/core';
import echarts from './setup';
import type { EChartsOption } from 'echarts';

export function useECharts(getOption: () => EChartsOption) {
  const containerRef: Ref<HTMLDivElement | null> = ref(null);
  const isDark = useDark();
  const chartRef = shallowRef<ReturnType<typeof echarts.init> | null>(null);
  let options: EChartsOption = {};

  const renderChart = async (nextOption: EChartsOption) => {
    if (!containerRef.value) return;
    options = nextOption;
    if (chartRef.value) {
      chartRef.value.setOption(options, true);
    } else {
      chartRef.value = echarts.init(containerRef.value, isDark.value ? 'dark' : 'light');
      chartRef.value.setOption(options, true);
    }
  };

  // 主题切换
  watch(isDark, (dark) => {
    if (chartRef.value && containerRef.value) {
      chartRef.value.dispose();
      chartRef.value = echarts.init(containerRef.value, dark ? 'dark' : 'light');
      chartRef.value.setOption(options, true);
    }
  });

  // option 变化
  watch(getOption, (nextOption) => {
    renderChart(nextOption);
  }, { deep: true });

  // 自适应尺寸
  useResizeObserver(containerRef, () => {
    chartRef.value?.resize?.();
  });

  onMounted(() => {
    renderChart(getOption());
  });

  onUnmounted(() => {
    chartRef.value?.dispose();
  });

  return { containerRef, getChart: () => chartRef.value };
}
