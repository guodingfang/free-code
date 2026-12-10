import { extractListLoose } from '../../Scene/shared/apiData';
import { readField } from '../../Scene/shared/fieldAccess';

/** 只保留对象项：接口 / 结构脚本可能返回 null 或标量，直接用它取字段会抛错 */
const objectRows = (list: unknown): any[] =>
  Array.isArray(list) ? list.filter((item: any) => item && typeof item === 'object') : [];

/**
 * 静态条目按 `visible === false` 过滤（排序面板的隐藏）。
 * 只用于**配置写入的条目**：接口返回的行也可能带 visible 字段，不能拿来当显隐开关。
 */
const configuredRows = (list: unknown): any[] => objectRows(list).filter((item: any) => item.visible !== false);

/** 绑定数据源时按 dataField 取数据行；未绑定或数据未就绪返回空数组 */
export function pickBoundRows(bound: boolean, apiData: any, dataField?: string): any[] {
  if (!bound) return [];
  return objectRows(extractListLoose(apiData, dataField));
}

export interface ResolvedDescriptionItem {
  label: string;
  value: any;
  span: number;
}

/**
 * 描述项：配了 field 从数据行取值，否则用静态 value；没配条目时用首行标量自动成项。
 */
export function resolveDescriptionItems(items: unknown, row: any): ResolvedDescriptionItem[] {
  const configured = configuredRows(items);
  if (configured.length) {
    return configured.map((item: any) => ({
      label: String(item.label ?? ''),
      value: item.field && row ? readField(row, item.field) : item.value,
      span: Number(item.span) > 0 ? Number(item.span) : 1,
    }));
  }
  if (!row || typeof row !== 'object') return [];
  return Object.keys(row)
    .filter((key) => row[key] === null || typeof row[key] !== 'object')
    .map((key) => ({ label: key, value: row[key], span: 1 }));
}

export interface ResolvedListRow {
  title: any;
  description: any;
  extra: any;
}

/**
 * 列表行：绑定数据源时按 dataField 取行再按三字段映射，否则用静态条目。
 */
export function resolveListRows(options: {
  bound: boolean;
  apiData: any;
  dataField?: string;
  titleField?: string;
  descriptionField?: string;
  extraField?: string;
  items: unknown;
}): ResolvedListRow[] {
  const { bound, apiData, dataField, titleField, descriptionField, extraField, items } = options;
  if (!bound) {
    return configuredRows(items).map((item: any) => ({
      title: item.title,
      description: item.description,
      extra: item.extra,
    }));
  }
  return pickBoundRows(true, apiData, dataField).map((record: any) => ({
    title: titleField ? readField(record, titleField) : record.title,
    description: descriptionField ? readField(record, descriptionField) : record.description,
    extra: extraField ? readField(record, extraField) : record.extra,
  }));
}
