import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Pagination } from '@free-code/ui';
import { listFooterClass } from './styles';

export interface ListPagination {
  page: number;
  total: number;
  pageSize: number;
}

/**
 * 列表页表格：统一无竖线、56px 行高、悬停高亮与分页脚，
 * 各页只提供列定义、数据与单元格插槽（cellSlots 的键与 column.field 同名）。
 */
export default defineComponent({
  name: 'AdminListTable',
  props: {
    columns: { type: Array as PropType<ITableColumn[]>, required: true },
    data: { type: Array as PropType<Record<string, any>[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    pagination: { type: Object as PropType<ListPagination>, default: undefined },
    pageSizes: { type: Array as PropType<number[]>, default: () => [10, 20, 50] },
    options: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
    gridEvents: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
    rowClassName: { type: [String, Function] as PropType<any>, default: undefined },
    cellSlots: { type: Object as PropType<Record<string, (params: any) => any>>, default: () => ({}) },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, default: undefined },
  },
  setup(props, { expose }) {
    const tableRef = ref<any>();

    expose({
      getTableRef: () => tableRef.value?.getTableRef?.(),
      getFullData: () => tableRef.value?.getFullData?.(),
      getCheckboxRecords: () => tableRef.value?.getCheckboxRecords?.(),
      reloadData: (data: any[]) => tableRef.value?.reloadData?.(data),
    });

    return () => (
      <VxeGridWrap
        class="admin-list-table"
        columns={props.columns}
        data={props.data}
        loading={props.loading}
        autoHeight
        options={{
          border: false,
          minHeight: '100%',
          ...props.options,
          rowConfig: { height: 56, ...(props.options?.rowConfig ?? {}) },
        }}
      >
        {{
          'grid-footer': props.pagination
            ? () => (
                <div class={listFooterClass}>
                  <Pagination
                    modelValue={props.pagination}
                    pageSizes={props.pageSizes}
                    layout="total, sizes, prev, pager, next, jumper"
                    onChange={(page: number, pageSize: number) => props.onPageChange?.(page, pageSize)}
                  />
                </div>
              )
            : undefined,
          default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
            <TableGrid
              ref={tableRef}
              columns={dynamicColumns}
              tableData={dynamicData}
              gridOptions={{
                ...dynamicOptions,
                rowConfig: { ...(dynamicOptions?.rowConfig ?? {}), isHover: true },
                rowClassName: props.rowClassName,
              }}
              gridEvents={props.gridEvents}
            >
              {{ ...props.cellSlots }}
            </TableGrid>
          ),
        }}
      </VxeGridWrap>
    );
  },
});
