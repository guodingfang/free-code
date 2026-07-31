import * as echarts from 'echarts'

import lightTheme from './theme/light.json'
import darkTheme from './theme/dark.json'

export const setupEcharts = () => {
    echarts.registerTheme('light', lightTheme)
    echarts.registerTheme('dark', darkTheme)

    return echarts
}
