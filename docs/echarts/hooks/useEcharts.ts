import { setupEcharts } from '@/echarts'
import type { EChartsOption } from 'echarts'
import { nextTick, onUnmounted, shallowRef, TemplateRef, watch, type Ref } from 'vue'
import { debounce } from 'lodash-es'
import { useResizeObserver } from '@vueuse/core'
import { useAppStore } from '@/store'
export const useEcharts = (containerRef: TemplateRef<HTMLElement>) => {
    const appStore = useAppStore()
    const echarts = setupEcharts()
    const chartRef = shallowRef()

    let options: EChartsOption = {}

    const renderChart = async (opt: EChartsOption) => {
        if (!containerRef.value) return

        options = opt
        if (chartRef.value) {
            chartRef.value.setOption(options, true)
        } else {
            chartRef.value = echarts.init(containerRef.value, appStore.theme)
            nextTick(() => {
                chartRef.value.setOption(options, true)
            })
        }
    }

    // 监听主题变化
    watch(
        () => appStore.theme,
        (newTheme) => {
            if (chartRef.value) {
                chartRef.value.dispose()
                chartRef.value = echarts.init(containerRef.value, newTheme)
                chartRef.value.setOption(options, true)
            }
        }
    )

    // const changeChartTheme = () => {
    //     if (
    //         chartRef.value &&
    //         containerRef.value?.clientWidth !== 0 &&
    //         containerRef.value?.clientHeight !== 0
    //     ) {
    //         chartRef.value.dispose()
    //         chartRef.value = echarts.init(containerRef.value, 'light')
    //         chartRef.value.setOption(options, true)
    //     }
    // }

    const handleResize = debounce(
        () => {
            chartRef.value?.resize?.()
        },
        300,
        {
            leading: true
        }
    )

    useResizeObserver(containerRef, async () => {
        if (containerRef.value?.clientWidth !== 0 && containerRef.value?.clientHeight !== 0) {
            handleResize()
        }
    })

    const getChart = () => {
        return chartRef.value
    }

    // onMounted(() => {
    //   window.addEventListener('resize', handleResize);
    // });

    // onBeforeUnmount(() => {
    //   window.removeEventListener('resize', handleResize);
    // });

    onUnmounted(() => {
        chartRef.value?.dispose()
    })

    return {
        renderChart,
        getChart
    }
}
