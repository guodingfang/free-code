import type { ImportSource } from '@free-code/types';

/** 引用项的来源模块名：优先模块编码，老数据只有 id；非引用返回空串 */
export const referenceModuleName = (source?: ImportSource): string => {
  if (source?.mode !== 'reference') return '';
  return source.moduleCode || source.moduleId || '';
};
