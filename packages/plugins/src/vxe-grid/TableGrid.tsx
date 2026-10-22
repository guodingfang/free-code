import { defineComponent, computed, ref } from 'vue';
import type { VxeGridPropTypes, VxeTablePropTypes, VxeTableDefines } from 'vxe-table';
import { VxeGrid } from 'vxe-table';
import 'vxe-table/lib/style.css';
import 'vxe-pc-ui/lib/style.css';
import { css } from '@emotion/css';

const containerCss = css({
  width: '100%',
  height: '100%',
  '.table-grid': {
    height: '100%',
    '.vxe-header--row': {
      '.vxe-cell': {
        minHeight: '36px !important',
      },
    },
    '.vxe-cell--checkbox .vxe-checkbox--icon.vxe-table-icon-checkbox-unchecked': {
      position: 'relative',
      '&::before': {
        opacity: 0,
      },
      '&::after': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: 0,
        width: '16px',
        height: '16px',
        border: '1px solid var(--el-border-color-light)',
        borderRadius: '4px',
      },
      '&:hover::after': {
        borderColor: 'var(--el-color-primary)',
      },
    },
    '::-webkit-scrollbar': {
      width: '8px',
      height: '8px',
    },
    '::-webkit-scrollbar-thumb': {
      borderRadius: '2px',
    },
  },
});

export default defineComponent({
  name: 'TableGrid',
  props: {
    columns: { type: Array as () => VxeGridPropTypes.Column[], required: true },
    tableData: { type: Array as () => VxeTablePropTypes.Data, default: () => [] },
    gridOptions: { type: Object as () => Omit<Record<string, any>, 'Columns' | 'Data'>, default: () => ({}) },
    gridEvents: { type: Object as () => Record<string, any>, default: () => ({}) },
  },
  setup(props, { slots, expose }) {
    const vxeTableRef = ref<InstanceType<typeof VxeGrid>>();

    // 扁平化所有列，包括子列
    const flatColumns = computed(() => {
      const result: VxeGridPropTypes.Column[] = [];
      const flatten = (columns: VxeGridPropTypes.Column[]) => {
        columns.forEach((column) => {
          if (column.children && column.children.length > 0) {
            flatten(column.children);
          } else {
            result.push(column);
          }
        });
      };
      flatten(props.columns);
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

    expose({
      getTableRef: () => vxeTableRef.value,
      getFullData: () => vxeTableRef.value?.getFullData(),
      getCheckboxRecords: () => vxeTableRef.value?.getCheckboxRecords(),
      reloadData: (data: VxeTablePropTypes.Data) => vxeTableRef.value?.reloadData(data),
      setMergeCells: (mergeCells: VxeTableDefines.MergeOptions[]) =>
        vxeTableRef.value?.setMergeCells(mergeCells),
      reloadRequest: () => vxeTableRef.value?.commitProxy('reload'),
      queryRequest: () => vxeTableRef.value?.commitProxy('query'),
    });

    return () => (
      <div class={containerCss}>
        <VxeGrid
          ref={vxeTableRef}
          columns={props.columns}
          data={props.tableData}
          v-slots={columnSlots.value}
          {...props.gridOptions}
          {...props.gridEvents}
          {...({ class: 'table-grid' } as any)}
        />
      </div>
    );
  },
});