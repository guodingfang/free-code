import { computed, defineComponent, ref } from 'vue';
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

// 行点击只服务于「点空白处打开详情」：按钮 / 链接 / 开关这类控件有自己的意图。
// 即使某个按钮忘了 stopPropagation，也不能顺带触发整行行为（否则会同时打开详情弹框）。
const ROW_CLICK_IGNORE_SELECTOR = [
  '[data-row-action]',
  'button',
  'a',
  'input',
  'textarea',
  'select',
  '[role="switch"]',
  '.el-switch',
  '.el-checkbox',
  '.el-radio',
  '.el-select',
  '.el-dropdown',
].join(', ');

const isInteractiveTarget = (event?: Event): boolean => {
  const target = event?.target;
  return target instanceof Element && Boolean(target.closest(ROW_CLICK_IGNORE_SELECTOR));
};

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
    /** 整行点击（打开详情）：自动补 cursor-pointer 并合并到 gridEvents.onCellClick */
    onRowClick: { type: Function as PropType<(row: any) => void>, default: undefined },
    cellSlots: { type: Object as PropType<Record<string, (params: any) => any>>, default: () => ({}) },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, default: undefined },
  },
  setup(props, { expose }) {
    const tableRef = ref<any>();

    const resolvedRowClassName = (params: any): string | undefined => {
      const base = typeof props.rowClassName === 'function' ? props.rowClassName(params) : props.rowClassName;
      return props.onRowClick ? [base, 'cursor-pointer'].filter(Boolean).join(' ') : base;
    };

    const resolvedGridEvents = computed(() => {
      if (!props.onRowClick) return props.gridEvents;
      return {
        ...props.gridEvents,
        onCellClick: (params: any) => {
          props.gridEvents?.onCellClick?.(params);
          if (isInteractiveTarget(params?.$event)) return;
          props.onRowClick?.(params.row);
        },
      };
    });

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
                rowClassName: resolvedRowClassName,
              }}
              gridEvents={resolvedGridEvents.value}
            >
              {{ ...props.cellSlots }}
            </TableGrid>
          ),
        }}
      </VxeGridWrap>
    );
  },
});
