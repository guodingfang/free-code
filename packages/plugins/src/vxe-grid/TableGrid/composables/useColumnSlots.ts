import { computed } from 'vue';
import type { Slots } from 'vue';
import type { VxeGridPropTypes } from 'vxe-table';

/**
 * 扁平化列（含子列），并按列声明的插槽名转发父组件的单元格渲染器。
 *
 * vxe 用 `column.slots.default` 的名字查找插槽，而父组件常按 field 命名；
 * 只按 field 转发时，声明名与 field 不同的列会报「插槽不存在」且单元格空白，
 * 所以这里优先按声明名转发，没有声明时再退回 field。
 */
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
    const forwarded: Record<string, (...args: any[]) => any> = {};
    const forward = (name: string) => {
      if (!forwarded[name]) forwarded[name] = (slotProps: any) => slots[name]!(slotProps);
    };
    flatColumns.value.forEach((column) => {
      const declared = column.slots?.default;
      if (typeof declared === 'string' && slots[declared]) {
        forward(declared);
        return;
      }
      const field = column.field;
      if (typeof field === 'string' && slots[field]) forward(field);
    });
    return forwarded;
  });

  return { flatColumns, columnSlots };
};
