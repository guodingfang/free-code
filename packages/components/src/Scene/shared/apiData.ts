/**
 * 场景组件从接口数据中提取列表。
 * 两类语义刻意保留差异：
 * - loose（ChartPro）：dataField 命中什么就返回什么，由调用方用 Array.isArray 判空；
 * - strict（TablePro）：只有命中数组才返回，否则 undefined 交调用方兜底。
 */

/** 宽松提取：纯数组直接用；否则按 dataField 取字段（可能不是数组） */
export const extractListLoose = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (dataField && apiData && typeof apiData === 'object') return apiData[dataField];
  return undefined;
};

/** 严格提取：纯数组直接用；dataField 命中数组才返回，否则 undefined */
export const extractListStrict = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (dataField && apiData && typeof apiData === 'object') {
    const value = apiData[dataField];
    if (Array.isArray(value)) return value;
  }
  return undefined;
};
