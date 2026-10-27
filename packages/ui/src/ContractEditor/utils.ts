import type { ContractField, ContractParam } from '@free-code/types';

export const isObjectType = (type: ContractField['type']) => type === 'object';

/** 可编辑子字段列表（object→properties；array(items=object)→items.properties；其余 null） */
export function childListOf(field: ContractField): ContractField[] | null {
  if (isObjectType(field.type)) return field.properties ?? null;
  if (field.type === 'array' && field.items?.type === 'object') return field.items.properties ?? null;
  return null;
}

export const blankField = (): ContractField => ({ name: '', type: 'string', origin: 'manual' });

export const blankParam = (): ContractParam => ({ name: '', in: 'query', type: 'string', required: false });

/** body 根为 object 时顶层字段在 properties；为 array（元素对象）时在 items.properties */
export function bodyRootList(rootField: ContractField): ContractField[] {
  if (rootField.type === 'array') {
    if (!rootField.items || rootField.items.type !== 'object') {
      rootField.items = { name: '', type: 'object', origin: 'manual', properties: [] };
    }
    return (rootField.items.properties ??= []);
  }
  return (rootField.properties ??= []);
}
