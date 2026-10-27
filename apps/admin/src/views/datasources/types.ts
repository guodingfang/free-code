import type { DataSource } from '@free-code/types';

/** 数据源表格行操作 */
export interface DataSourceRowActions {
  create: () => void;
  edit: (row: DataSource) => void;
  remove: (row: DataSource) => void;
}
