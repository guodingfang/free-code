/**
 * 场景组件提取列表：loose（ChartPro）命中即返回，strict（TablePro）只认数组。
 */

/**
 * 按 dataField 取值，支持点号路径（`page.records`）。
 *
 * 先按整串当键查一次：字段名本身带点（`{'a.b': [...]}`）时不能被路径解析抢走。
 */
function readDataField(apiData: any, dataField: string): unknown {
  if (!apiData || typeof apiData !== 'object') return undefined;
  if (Object.prototype.hasOwnProperty.call(apiData, dataField)) return apiData[dataField];
  if (!dataField.includes('.')) return undefined;
  let current: any = apiData;
  for (const segment of dataField.split('.')) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined;
    current = current[segment];
  }
  return current;
}

/** 宽松提取：纯数组直接用；否则按 dataField 取字段（可能不是数组） */
export const extractListLoose = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (!dataField) return undefined;
  return readDataField(apiData, dataField) as any[] | undefined;
};

/** 严格提取：纯数组直接用；dataField 命中数组才返回，否则 undefined */
export const extractListStrict = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (!dataField) return undefined;
  const value = readDataField(apiData, dataField);
  return Array.isArray(value) ? value : undefined;
};
