import type { ChartOptions, OptionsItem, SeriesItem } from '@/echarts/types'

import type { MultipleEChartsOption } from '../types'
import { isObject, omit } from 'lodash-es'
import { formatter } from '../utils'
import { AdapterYAxisEnum, GridEnum } from '../enums'
import { roundByMagnitude } from '@/echarts/utils'
import { YAXisOption } from 'echarts/types/dist/shared'

export const useOptions = () => {
    const defaultGridTop = 12
    const defaultTitleTop = 3
    const defaultLegendTop = 6

    /**
     * 获取每个图表的位置
     * @param item 图表数据
     * @param index 图表索引
     * @param total 图表总数
     * @returns 图表位置
     **/
    const getPosition = (item: OptionsItem, index: number, total: number) => {
        const topRatio: number = index / total
        const heightRato: number = 1 / total

        const defaultGrid = {
            left: GridEnum.Left,
            right: GridEnum.Right,
            top: total === 1 ? (item.title ? '20%' : '17%') : `${topRatio * 90 + defaultGridTop}%`,
            height: total === 1 ? '66%' : `${heightRato * 56}%`
        }

        const defaultTitle = {
            text: item.title,
            top: `${topRatio * 90 + defaultTitleTop}%`,
            left: 10
        }

        const defaultLegend = {
            data: item.series.map((item) => item.name),
            top: total === 1 ? (item.title ? '11%' : '6%') : `${topRatio * 90 + defaultLegendTop}%`,
            left: 'center'
        }

        const gird = item.grid || defaultGrid
        const title = item.title ? (isObject(item.title) ? item.title : defaultTitle) : {}
        const legend = item.legend || defaultLegend
        return {
            gird,
            title,
            legend: {
                ...legend,
                selected: item.series.reduce(
                    (prev, cur) => {
                        if (cur.hidden) {
                            prev[cur.name] = false
                        } else {
                            prev[cur.name] = true
                        }
                        return prev
                    },
                    {} as Record<string, boolean>
                )
            }
        }
    }

    const getMark = ({
        markPoint,
        markLine
    }: {
        markPoint?: ('min' | 'max' | 'average')[]
        markLine?: ('min' | 'max' | 'average')[]
    }) => {
        const keys = {
            min: '最小值',
            max: '最大值',
            average: '平均值'
        }

        return {
            markPoint: {
                symbol: 'rect',
                symbolSize: '30',
                data: markPoint?.map((item) => {
                    return {
                        type: item,
                        name: keys[item],
                        symbolSize: 1,
                        label: {
                            color: '#fff',
                            backgroundColor: 'inherit',
                            padding: [0, 7],
                            height: 22
                        },
                        symbolOffset: item === 'max' ? [0, -15] : [0, 15]
                    }
                })
            },
            markLine: {
                symbol: ['none', 'none'],
                animation: false,
                data: markLine?.map((item) => {
                    return {
                        type: item,
                        name: keys[item]
                    }
                })
            }
        }
    }

    /**
     * 获取每个图表的系列数据
     * @param items 图表系列数据
     * @param index 图表索引
     * @returns 图表系列数据
     */
    const getSeriesItem = (items: SeriesItem[], index: number) => {
        return items.map((item) => ({
            name: item.name,
            type: item.type,
            xAxisIndex: index,
            yAxisIndex: item.yAxis === 'right' ? index * 2 + 1 : index * 2,
            data: item.data,
            ...getMark({ markPoint: item.markPoint, markLine: item.markLine }),
            ...omit(item, ['name', 'type', 'data', 'yAxis', 'markPoint', 'markLine'])
        }))
    }

    /**
     * 重新分组y轴显示范围数据
     * @param series 图表系列数据
     * @returns
     */
    // const regroupAdapterYAxis = (series: SeriesItem[], adapterYAxis: ('left' | 'right')[]) => {
    //     const valueArea: {
    //         leftMin?: number
    //         leftMax?: number
    //         rightMin?: number
    //         rightMax?: number
    //     } = {}

    //     series.forEach((seriesItem) => {
    //         const { yAxis = 'left' } = seriesItem

    //         if (adapterYAxis.includes(yAxis)) {
    //             if (seriesItem?.yAxis === 'right') {
    //                 const rightMin = Math.min(...(seriesItem.data as number[]))
    //                 const rightMax = Math.max(...(seriesItem.data as number[]))

    //                 if (valueArea.rightMin) {
    //                     valueArea.rightMin = Math.min(valueArea.rightMin, rightMin)
    //                 } else {
    //                     valueArea.rightMin = rightMin
    //                 }
    //                 if (valueArea.rightMax) {
    //                     valueArea.rightMax = Math.max(valueArea.rightMax, rightMax)
    //                 } else {
    //                     valueArea.rightMax = rightMax
    //                 }
    //             } else {
    //                 const leftMin = Math.min(...(seriesItem.data as number[]))
    //                 const leftMax = Math.max(...(seriesItem.data as number[]))
    //                 if (valueArea.leftMin) {
    //                     valueArea.leftMin = Math.min(valueArea.leftMin, leftMin)
    //                 } else {
    //                     valueArea.leftMin = leftMin
    //                 }
    //                 if (valueArea.leftMax) {
    //                     valueArea.leftMax = Math.max(valueArea.leftMax, leftMax)
    //                 } else {
    //                     valueArea.leftMax = leftMax
    //                 }
    //             }
    //         }
    //     })

    //     // 处理 Min/Max 值，根据每个值的数量级动态取整
    //     for (const key in valueArea) {
    //         const value = valueArea[key]
    //         if (value === undefined) continue

    //         if (key.includes('Min')) {
    //             valueArea[key] = roundByMagnitude(value, 'min')
    //         } else if (key.includes('Max')) {
    //             valueArea[key] = roundByMagnitude(value, 'max')
    //         }
    //     }

    //     return valueArea
    // }

    const renderOptions = (opts: ChartOptions) => {
        const { config, data } = opts
        const {
            showZoom = true,
            showTooltip = true,
            showTitle = true,
            showLegend = true,
            tooltipFormatter = formatter,
            showFormatterUnit = false,
            axisPointer = { type: 'shadow' }
        } = config || {}
        const options: MultipleEChartsOption = {
            grid: [],
            xAxis: [],
            yAxis: [],
            title: [],
            legend: [],
            tooltip: {
                appendToBody: true,
                show: showTooltip,
                trigger: 'axis',
                axisPointer,
                confine: false,
                formatter: ((params: Record<string, any>[]) => {
                    if (showFormatterUnit) {
                        params.forEach((item: Record<string, any>) => {
                            const curGrid = data?.[item.axisIndex]
                            const yAxis =
                                curGrid.series.find((s) => s.name === item.seriesName)?.yAxis ||
                                'left'
                            item.unit =
                                yAxis === 'right'
                                    ? curGrid?.formatterUnit?.[1]
                                    : curGrid?.formatterUnit?.[0]
                        })
                    }
                    return tooltipFormatter(params)
                }) as any
            },
            axisPointer: {
                link: [
                    {
                        xAxisIndex: 'all'
                    }
                ]
            },
            dataZoom: showZoom
                ? [
                      { type: 'inside', xAxisIndex: opts.data.map((_, index) => index) },
                      { type: 'slider', xAxisIndex: opts.data.map((_, index) => index) }
                  ]
                : [{ show: false }, { show: false }],
            color: [],
            series: []
        }

        const total = opts.data.length
        opts.data.forEach((item, index) => {
            const { adapterYAxis = null } = item

            const { gird, title, legend } = getPosition(item, index, total)

            options.grid.push(gird)
            showTitle && options.title.push(title)
            showLegend && options.legend.push(legend)

            options.xAxis.push({
                data: opts.xAxis || [],
                gridIndex: index,
                axisLabel: {
                    show: index === opts.data.length - 1
                },
                ...config?.xAxis
            })

            const leftYAxis: YAXisOption = {
                type: 'value',
                gridIndex: index,
                name: item?.unit?.[0],
                nameGap: 17,
                axisLabel: {
                    formatter: function (value) {
                        // 保留两位小数
                        return value.toFixed(2)
                    }
                },
                ...config?.yAxis
            }

            const rightYAxis: YAXisOption = {
                type: 'value',
                gridIndex: index,
                name: item?.unit?.[1],
                nameGap: 17,
                axisLabel: {
                    formatter: function (value) {
                        // 保留两位小数
                        return value.toFixed(2)
                    }
                },
                ...config?.yAxis
            }

            if (adapterYAxis) {
                if (
                    adapterYAxis.some((item) =>
                        [AdapterYAxisEnum.Left, AdapterYAxisEnum.LeftMax].includes(item)
                    )
                ) {
                    leftYAxis.max = ({ max }) => {
                        return roundByMagnitude(max, 'max')
                    }
                }
                if (
                    adapterYAxis.some((item) =>
                        [AdapterYAxisEnum.Left, AdapterYAxisEnum.LeftMin].includes(item)
                    )
                ) {
                    leftYAxis.min = ({ min }) => {
                        return roundByMagnitude(min, 'min')
                    }
                }
                if (
                    adapterYAxis.some((item) =>
                        [AdapterYAxisEnum.Right, AdapterYAxisEnum.RightMax].includes(item)
                    )
                ) {
                    rightYAxis.max = ({ max }) => {
                        return roundByMagnitude(max, 'max')
                    }
                }
                if (
                    adapterYAxis.some((item) =>
                        [AdapterYAxisEnum.Right, AdapterYAxisEnum.RightMin].includes(item)
                    )
                ) {
                    rightYAxis.min = ({ min }) => {
                        return roundByMagnitude(min, 'min')
                    }
                }
            }

            options.yAxis.push(leftYAxis, rightYAxis)

            // getSeriesItem(item.series, index)

            options.series.push(...getSeriesItem(item.series, index))
        })

        return options
    }

    return {
        renderOptions
    }
}
