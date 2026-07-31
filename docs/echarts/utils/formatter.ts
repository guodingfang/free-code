export const formatter = (params: Record<string, any>[]) => {
    let result = ''
    let axisIndex = -1
    const flexStyle = 'style="display: flex; align-items: center; justify-content: space-between;"'

    const renderTitle = (title: string) => `<p">${title}</p>`

    const renderLabel = (label: string, color: string) => `
        <span style="display: inline-flex; align-items: center; line-height: 30px;">
          <span style="display:inline-block;margin-right:6px;border-radius:6px;width:6px;height:6px;background-color:${color};"></span>
          ${label}：
        </span>`

    const renderValue = (value: number | string, unit?: string) =>
        `<span style="display: inline-block; margin-left: 20px; color: var(--foreground-color-deep)">${value ?? '--'}${unit ?? ''}</span>`

    params.forEach((item: any, index: number) => {
        // 给每个图例加一个标题
        if (item.axisIndex !== axisIndex) {
            axisIndex = item.axisIndex
            result += renderTitle(item.axisValueLabel)
        }
        if (item.seriesName) {
            result += `<p ${flexStyle}>${renderLabel(item.seriesName, item.color)} ${renderValue(item.value, item.unit)}</p>`
        }
    })
    return result
}
