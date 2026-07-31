<template>
    <div :id="props.id" ref="containerRef" class="size-full overflow-hidden"></div>
</template>

<script setup lang="ts">
import { ref, useId, useTemplateRef } from 'vue'
import { useEcharts, useOptions } from '@/echarts'
import type { ChartOptions } from '@/echarts/types'

defineOptions({
    name: 'GeneralBase'
})

const props = withDefaults(defineProps<{ id?: string }>(), {
    id: useId()
})

const containerRef = useTemplateRef<HTMLDivElement>('containerRef')

const { renderChart, getChart } = useEcharts(containerRef)
const { renderOptions } = useOptions()

const initChart = (opts: ChartOptions) => {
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
