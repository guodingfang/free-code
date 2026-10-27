import type { ModuleVariable } from '@free-code/types';

/** 值展示：object → 缩进 JSON，boolean → true/false，其余原样 */
export const formatValue = (variable: ModuleVariable): string => {
  if (variable.value === null || variable.value === undefined || variable.value === '') return '—';
  if (variable.valueType === 'object' && typeof variable.value === 'object') return JSON.stringify(variable.value);
  return String(variable.value);
};
