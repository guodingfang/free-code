import type { StyleSet } from '@free-code/types';

export type PageStyleSetMode = 'inherit' | 'none' | 'custom';

/** 列表行：id 与解析后的样式集（失效时为 undefined） */
export interface PageStyleSetRow {
  id: string;
  styleSet?: StyleSet;
}
