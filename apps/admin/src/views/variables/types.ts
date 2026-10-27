import type { ModuleVariable } from '@free-code/types';

/** 变量表格行操作 */
export interface VariableRowActions {
  create: () => void;
  edit: (row: ModuleVariable) => void;
  remove: (row: ModuleVariable) => void;
}
