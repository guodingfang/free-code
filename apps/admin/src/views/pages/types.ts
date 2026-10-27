import type { PageMeta } from '@free-code/types';

/** 页面表格行操作（由列表 composable 提供，表格组件只负责渲染按钮） */
export interface PageRowActions {
  openDetail: (row: PageMeta) => void;
  edit: (row: PageMeta) => void;
  preview: (row: PageMeta) => void;
  copy: (row: PageMeta) => void;
  publish: (row: PageMeta) => void;
  offline: (row: PageMeta) => void;
  saveAsTemplate: (row: PageMeta) => void;
  openVersions: (row: PageMeta) => void;
  remove: (row: PageMeta) => void;
}
