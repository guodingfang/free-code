<template>
    <div :id="props.id" ref="containerRef" class="size-full overflow-hidden"></div>
</template>

<script setup lang="ts">
import { ref, useId, useTemplateRef } from 'vue'
import { useEcharts, useOptions } from '@/echarts'
import type { ChartOptions } from '@/echarts/types'

defineOptions({
    name: 'LineCartesian2d'
})

const props = withDefaults(defineProps<{ id?: string }>(), {
    id: useId()
})

const containerRef = useTemplateRef<HTMLDivElement>('containerRef')
const { renderChart, getChart } = useEcharts(containerRef)
const { renderOptions } = useOptions()

const initChart = (opts: ChartOptions<'line'>) => {
    // 增加2d的lines动效
    opts.data.forEach((item) => {
        const cartesian2dLines: any[] = []
        item.series.forEach((item) => {
            cartesian2dLines.push({
                showSymbol: false,
                name: item.name,
                data: [
                    {
                        coords: item.data.map((d, index) => [opts.xAxis[index], d])
                    }
                ],
                type: 'lines',
                polyline: true,
                coordinateSystem: 'cartesian2d',
                zlevel: 1,
                effect: {
                    show: true,
                    period: 6,
                    symbolSize: 6
                },
                lineStyle: {
                    color: '#fff',
                    width: 1,
                    opacity: 0,
                    curveness: 0,
                    cap: 'round'
                }
            })
        })

        item.series = [...item.series, ...cartesian2dLines]
    })

    const options = renderOptions(opts)
    renderChart(options)
}

defineExpose({
    initChart,
    getChart
})
</script>
<style scoped lang="scss">
.size-full {
    width: 100%;
    height: 100%;
}

.overflow-hidden {
    overflow: hidden;
}
</style>
