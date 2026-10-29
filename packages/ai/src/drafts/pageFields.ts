import type { ComponentEntryType } from '@free-code/types';

const MAX_FIELDS = 120;

export interface PageFieldHint {
  elementId: string;
  elementType: string;
  elementName: string;
  field: string;
  label?: string;
}

/** 扫描页面已绑定的字段（表单项 formItem.name / 表格列 field），供变量与字典生成参考 */
export function collectPageFields(elementsMap: Record<string, ComponentEntryType> | null | undefined): PageFieldHint[] {
  const fields: PageFieldHint[] = [];
  const seen = new Set<string>();

  Object.values(elementsMap || {}).forEach((entry) => {
    if (!entry || fields.length >= MAX_FIELDS) return;
    const props = entry.config?.props as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object' || Array.isArray(props)) return;

    const base = { elementId: entry.id, elementType: entry.type, elementName: String(entry.name || entry.type) };
    const push = (field: unknown, label: unknown) => {
      if (typeof field !== 'string' || !field.trim()) return;
      const trimmed = field.trim().slice(0, 60);
      if (seen.has(trimmed) || fields.length >= MAX_FIELDS) return;
      seen.add(trimmed);
      fields.push({
        ...base,
        field: trimmed,
        ...(typeof label === 'string' && label.trim() ? { label: label.trim().slice(0, 40) } : {}),
      });
    };

    const formItem = props.formItem;
    if (formItem && typeof formItem === 'object' && !Array.isArray(formItem)) {
      const item = formItem as Record<string, unknown>;
      push(item.name, item.label);
    }

    if (Array.isArray(props.columns)) {
      (props.columns as Array<Record<string, unknown>>).forEach((column) => {
        if (!column || typeof column !== 'object') return;
        push(column.field, column.title);
      });
    }
  });

  return fields;
}
