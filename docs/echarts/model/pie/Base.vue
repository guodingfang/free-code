<template>
    <div :id="props.id" ref="containerRef" class="size-full overflow-hidden"></div>
</template>

<script setup lang="ts">
import { ref, useId, useTemplateRef } from 'vue'
import { ChartConfig, useEcharts } from '@/echarts'
import { EChartsOption } from 'echarts'

defineOptions({
    name: 'PieBase'
})

const props = withDefaults(defineProps<{ id?: string }>(), {
    id: useId()
})

const containerRef = useTemplateRef<HTMLDivElement>('containerRef')
const { renderChart, getChart } = useEcharts(containerRef)

const renderFormatterElement = (label: string, value: string) => {
    return `
        <div style="width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px">
            <span>${label}</span>
            <span>${value}</span>
        </div>
    `
}

const initChart = (opts: {
    data: Record<string, any>[]
    config?: ChartConfig
    legendDirection?: 'left' | 'top'
    valueUnit?: string
}) => {
    const { config, legendDirection = 'left', valueUnit = '数值' } = opts

    const legend: EChartsOption['legend'] = {
        orient: 'vertical',
        right: 20,
        top: 'center',
        itemGap: 20,
        itemWidth: 12,
        itemHeight: 12
    }

    if (legendDirection === 'top') {
        legend.orient = 'horizontal'
        legend.top = 20
        legend.left = 'center'
    }

    const options = {
        tooltip: {
            trigger: 'item',
            formatter:
                config?.tooltipFormatter ||
                ((params: Record<string, any>) => {
                    return `
                    <div style="min-width: 120px; display: flex; flex-direction: column; gap: 4px;">
                        ${renderFormatterElement('类型名称', params.name)}
                        ${renderFormatterElement(valueUnit, params.value)}
                        ${renderFormatterElement('占比', `${params.percent.toFixed(2)}%`)}
                    </div>
                    `
                })
        },
        legend,
        series: [
            {
                name: '',
                type: 'pie',
                radius: ['40%', '70%'],
                avoidLabelOverlap: false,
                padAngle: 1,
                itemStyle: {
                    borderRadius: 0
                },
                label: {
                    show: false,
                    position: 'center'
                },
                labelLine: {
                    show: false
                },
                data: opts.data
            }
        ]
    }
    renderChart(options as EChartsOption)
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
