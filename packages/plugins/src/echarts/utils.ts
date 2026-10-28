/** 根据数量级取整：type 'min' 向下、'max' 向上。 */
export function roundByMagnitude(value: number, type: 'min' | 'max'): number {
  if (!value) return value;
  const roundUnit = Number('1'.padEnd(Math.abs(value).toFixed(0).length, '0') || 0);
  const lastNumberUnit = roundUnit / 10;
  if (!lastNumberUnit) return value;
  const result =
    type === 'min'
      ? Math.ceil(value / lastNumberUnit) * lastNumberUnit - lastNumberUnit
      : Math.ceil(value / lastNumberUnit) * lastNumberUnit;
  return Number(result.toFixed(2));
}

export function formatter(params: Record<string, any>[]) {
  let result = '';
  let axisIndex = -1;
  const flexStyle = 'style="display: flex; align-items: center; justify-content: space-between;"';

  const renderTitle = (title: string) => `<p>${title}</p>`;

  const renderLabel = (label: string, color: string) =>
    `<span style="display: inline-flex; align-items: center; line-height: 14px;">
      <span style="display:inline-block;margin-right:6px;border-radius:6px;width:6px;height:6px;background-color:${color};"></span>
      ${label}：
    </span>`;

  const renderValue = (value: number | string, unit?: string) =>
    `<span style="display: inline-block; margin-left: 20px; color: var(--foreground-color-emphasis)">${value ?? '--'}${unit ?? ''}</span>`;

  params.forEach((item: any) => {
    if (item.axisIndex !== axisIndex) {
      axisIndex = item.axisIndex;
      result += renderTitle(item.axisValueLabel);
    }
    if (item.seriesName) {
      result += `<p ${flexStyle}>${renderLabel(item.seriesName, item.color)} ${renderValue(item.value, item.unit)}</p>`;
    }
  });
  return result;
}
