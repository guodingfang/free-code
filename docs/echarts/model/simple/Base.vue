<template>
    <div :id="props.id" ref="containerRef" class="size-full overflow-hidden"></div>
</template>

<script setup lang="ts">
import { ref, useId, useTemplateRef } from 'vue'
import { useEcharts, useOptions } from '@/echarts'
import type { SimpleChartOptions } from '@/echarts/types'

defineOptions({
    name: 'SimpleBase'
})

const props = withDefaults(defineProps<{ id?: string }>(), {
    id: useId()
})

const containerRef = useTemplateRef<HTMLDivElement>('containerRef')

const { renderChart, getChart } = useEcharts(containerRef)
const { renderOptions } = useOptions()

const initChart = (opts: SimpleChartOptions) => {
    const options = {
        grid: {
            top: 34,
            left: 40,
            right: 20,
            bottom: 24
        },
        tooltip: {
            trigger: 'axis'
        },
        xAxis: {
            type: 'category',
            data: opts.xAxis
        },
        yAxis: {
            name: opts.unit[0],
            type: 'value'
        },
        series: opts.data.map((item) => {
            return {
                name: item.name,
                data: item.data,
                type: item.type
            }
        })
    }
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
