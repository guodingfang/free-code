import { computed } from 'vue';
import type { Slots } from 'vue';
import type { VxeGridPropTypes } from 'vxe-table';

/** 扁平化列（含子列）并转发父组件按字段传入的列渲染器 */
export const useColumnSlots = (columns: () => VxeGridPropTypes.Column[], slots: Slots) => {
  // 扁平化所有列，包括子列
  const flatColumns = computed(() => {
    const result: VxeGridPropTypes.Column[] = [];
    const flatten = (list: VxeGridPropTypes.Column[]) => {
      list.forEach((column) => {
        if (column.children && column.children.length > 0) {
          flatten(column.children);
        } else {
          result.push(column);
        }
      });
    };
    flatten(columns());
    return result;
  });

  // 构建动态列插槽，转发父组件传入的列渲染器
  const columnSlots = computed(() => {
    return flatColumns.value.reduce(
      (accumulator, column) => {
        const field = column.field;
        if (field && slots[field]) {
          accumulator[field] = (slotProps: any) => slots[field]!(slotProps);
        }
        return accumulator;
      },
      {} as Record<string, (...args: any[]) => any>,
    );
  });

  return { flatColumns, columnSlots };
};
