import * as echarts from 'echarts';

export const renderColorLinearGradient = (
  startColor: string,
  endColor: string,
  direction: 'vertical' | 'horizontal' = 'vertical'
) => {
  const coords = direction === 'horizontal' ? [0, 0, 1, 0] : [0, 0, 0, 1]
  return new echarts.graphic.LinearGradient(
    coords[0], coords[1], coords[2], coords[3],
    [
      { offset: 0, color: startColor },
      { offset: 1, color: endColor }
    ]
  )
}
