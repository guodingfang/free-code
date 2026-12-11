import { computed, toRaw, toValue } from 'vue';
import type { VxeGridPropTypes, VxeTableProps } from 'vxe-table';
import type { ITableColumn } from '../../types';
import { omit } from '../../utils';

interface GridColumnsOptions {
  columns: ITableColumn[];
  data: Record<string, any>[];
  options: Omit<VxeTableProps, 'Columns' | 'Data'>;
  loading: boolean;
  autoHeight: boolean;
}

/** 列/数据/options 归一化：只处理 wrapper 这一套语义（hidden、枚举字典），不接管 TableGrid 的扁平化 */
export const useGridColumns = (props: GridColumnsOptions, gridContentHeight: () => number) => {
  // 处理列定义：过滤 hidden 列、枚举列格式化、对齐/溢出默认值
  const dynamicColumns = computed<VxeGridPropTypes.Column[]>(() => {
    const renderColumns = (columns: ITableColumn[]): VxeGridPropTypes.Column[] => {
      return columns
        .filter((item) => !toValue(item.hidden))
        .map((item) => {
          const column = { ...item } as any;
          column.align = column.align || 'center';
          // 只补默认值：无条件赋值会让列上显式写的 showOverflow: false 失效（多行单元格就永远做不到）
          column.showOverflow = item.showOverflow ?? true;

          if (item.enum) {
            return {
              ...omit(column, ['enum', 'dict']),
              type: 'html',
              children: item.children ? renderColumns(toRaw(item.children)) : undefined,
              formatter: ({ cellValue }: { cellValue: any }) => {
                const current = item.dict?.find((entry) => entry.value === cellValue);
                return `<span class="${current?.className || ''}">${current?.label || ''}</span>`;
              },
            };
          } else {
            return {
              ...column,
              children: item.children ? renderColumns(toRaw(item.children)) : undefined,
            };
          }
        });
    };
    return renderColumns(toRaw(props.columns));
  });

  const dynamicData = computed<Record<string, any>[]>(() => {
    return props.data || [];
  });

  const dynamicOptions = computed<VxeTableProps>(() => {
    const minHeight = props.data ? (props.data.length ? '0' : '200px') : '0';

    const options = { ...props.options };

    if (props.autoHeight) {
      options.maxHeight = gridContentHeight() || 0;
    }

    return {
      border: true,
      scrollbarConfig: {
        width: 16,
        height: 16,
      },
      loading: props.loading,
      minHeight,
      ...options,
      rowConfig: {
        useKey: true,
        // 与 13px 正文字号配套的紧凑行高；调用方可通过 options.rowConfig 覆盖
        height: 40,
        ...options?.rowConfig,
      },
      columnConfig: {
        useKey: true,
        ...options?.columnConfig,
      },
    } as VxeTableProps;
  });

  return { dynamicColumns, dynamicData, dynamicOptions };
};
