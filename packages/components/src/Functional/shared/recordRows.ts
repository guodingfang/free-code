import { extractListLoose } from '../../Scene/shared/apiData';
import { readField } from '../../Scene/shared/fieldAccess';

/** 只保留对象项：接口 / 结构脚本可能返回 null 或标量，直接用它取字段会抛错 */
const objectRows = (list: unknown): any[] =>
  Array.isArray(list) ? list.filter((item: any) => item && typeof item === 'object') : [];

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
 * 描述列表的条目解析：
 * - 面板配了条目：配了 field 的从数据行取值，否则用静态 value；
 * - 没配条目但拿到了数据行：用首行的标量字段自动成项，接口驱动时不用逐条配置。
 */
export function resolveDescriptionItems(items: unknown, row: any): ResolvedDescriptionItem[] {
  const configured = objectRows(items);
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
 * 列表行解析：绑定了数据源时按 dataField 取数据行再按三个字段映射，
 * 否则使用面板里配置的静态条目（字段名留空时按行内同名键取值）。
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
    return objectRows(items).map((item: any) => ({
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
