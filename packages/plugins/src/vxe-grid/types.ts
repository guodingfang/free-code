import type { VxeGridPropTypes, VxeTableProps, VxeTablePropTypes } from 'vxe-table';

/**
 * 扩展的表格列定义，支持树形结构、隐藏、枚举字典等
 */
export interface ITableColumn extends VxeGridPropTypes.Column {
  children?: ITableColumn[];
  hidden?: any;
  enum?: boolean;
  dict?: { label: string; value: number | string; className?: string }[];
}

/**
 * TableGrid 组件 Props
 */
export interface TableGridProps {
  columns: VxeGridPropTypes.Column[];
  tableData?: VxeTablePropTypes.Data;
  gridOptions?: Omit<VxeTableProps, 'Columns' | 'Data'>;
  gridEvents?: Record<string, any>;
}

/**
 * VxeGridWrap 组件 Props
 */
export interface VxeGridWrapProps {
  columns: ITableColumn[];
  data?: Record<string, any>[];
  options?: Omit<VxeTableProps, 'Columns' | 'Data'>;
  headerPadding?: string;
  loading?: boolean;
  autoHeight?: boolean;
}
