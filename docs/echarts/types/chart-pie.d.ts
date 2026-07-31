export interface PieSeriesItem {
    name: string
    data: number[]
    [key: string]: any
}

export interface ChartPieOptions {
    series: PieSeriesItem[]
    config?: {
        [key: string]: any
    }
}
