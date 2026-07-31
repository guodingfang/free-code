/**
 * 根据数量级动态取整
 * @param value 要取整的值
 * @param type 是否为最小值（向上取整）或最大值（向下取整）（'min' 或 'max'）
 * @returns 取整后的值
 */
export const roundByMagnitude = (value: number, type: 'min' | 'max'): number => {
    if (!value) return value

    const roundUnit = Number('1'.padEnd(Math.abs(value).toFixed(0)?.length, '0') || 0)
    const lastNumberUnit = roundUnit / 10

    if (!lastNumberUnit) return value

    let result = 0
    if (type === 'min') {
        result = Math.ceil(value / lastNumberUnit) * lastNumberUnit - lastNumberUnit
    } else {
        result = Math.ceil(value / lastNumberUnit) * lastNumberUnit
    }
    return Number(result.toFixed(2))
}
