/** 解析 config.props.data，兼容 JSON 字符串和原始数组 */
export function parseData(raw: any): any[] {
  if (!raw) return [];
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return []; }
  }
  return raw;
}

/** 解析坐标轴数据，兼容逗号字符串和数组 */
export function parseAxis(raw: any): any[] {
  if (!raw) return [];
  if (typeof raw === 'string') return raw.split(',').map((segment) => segment.trim()).filter(Boolean);
  return raw;
}
