import type { ImportSource } from '@free-code/types';

export type { PageEnvPointerRow } from '../envPointers';

export type PageSectionKey =
  'basic' | 'versions' | 'interceptors' | 'apis' | 'variables' | 'dicts' | 'stylesets' | 'structure';

export interface PageSectionDef {
  key: PageSectionKey;
  label: string;
  icon: any;
  description: string;
  count?: number;
}

/** 接口分区的行数据（由 schema.apis 展平） */
export interface PageApiRow {
  id: string;
  name: string;
  sourceType: string;
  method: string;
  url: string;
  autoLoad: boolean;
  description: string;
}

/** 页面结构分区的行数据（由 elements 树按深度展平） */
export interface PageStructureRow {
  id: string;
  name: string;
  type: string;
  depth: number;
  childCount: number;
}

/** 页面内资源（接口 / 变量 / 字典）来自哪里：页面自建，还是从模块导入 */
export function sourceOriginLabel(source?: ImportSource): string {
  if (!source) return '页面自建';
  return source.mode === 'snapshot' ? '模块快照' : '模块引用';
}
