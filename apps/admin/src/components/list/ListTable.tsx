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
  '.vxe-checkbox',
].join(', ');

const isInteractiveTarget = (event?: Event): boolean => {
  const target = event?.target;
  return target instanceof Element && Boolean(target.closest(ROW_CLICK_IGNORE_SELECTOR));
};

/**
 * 列表表格：无竖线、56px 行高、统一分页脚；页面只给列定义与 `cellSlots`。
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
    /** 首列加多选框；配合 onSelectionChange 使用 */
    selectable: { type: Boolean, default: false },
    onSelectionChange: { type: Function as PropType<(rows: any[]) => void>, default: undefined },
    cellSlots: { type: Object as PropType<Record<string, (params: any) => any>>, default: () => ({}) },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, default: undefined },
  },
  setup(props, { expose }) {
    const tableRef = ref<any>();

    const resolvedColumns = computed<ITableColumn[]>(() =>
      props.selectable
        ? [{ type: 'checkbox', width: 44, fixed: 'left' } as ITableColumn, ...props.columns]
        : props.columns,
    );

    const notifySelection = () => {
      props.onSelectionChange?.(tableRef.value?.getCheckboxRecords?.() ?? []);
    };

    const resolvedRowClassName = (params: any): string | undefined => {
      const base = typeof props.rowClassName === 'function' ? props.rowClassName(params) : props.rowClassName;
      return props.onRowClick ? [base, 'cursor-pointer'].filter(Boolean).join(' ') : base;
    };

    const resolvedGridEvents = computed(() => {
      const events: Record<string, any> = { ...props.gridEvents };
      if (props.onRowClick) {
        events.onCellClick = (params: any) => {
          props.gridEvents?.onCellClick?.(params);
          // 多选框列有自己的意图，不能顺带打开详情
          if (params?.column?.type === 'checkbox' || isInteractiveTarget(params?.$event)) return;
          props.onRowClick?.(params.row);
        };
      }
      if (props.onSelectionChange) {
        events.onCheckboxChange = (...args: any[]) => {
          props.gridEvents?.onCheckboxChange?.(...args);
          notifySelection();
        };
        events.onCheckboxAll = (...args: any[]) => {
          props.gridEvents?.onCheckboxAll?.(...args);
          notifySelection();
        };
      }
      return events;
    });

    expose({
      getTableRef: () => tableRef.value?.getTableRef?.(),
      getFullData: () => tableRef.value?.getFullData?.(),
      getCheckboxRecords: () => tableRef.value?.getCheckboxRecords?.(),
      reloadData: (data: any[]) => tableRef.value?.reloadData?.(data),
      clearSelection: () => {
        tableRef.value?.getTableRef?.()?.clearCheckboxRow?.();
        props.onSelectionChange?.([]);
      },
    });

    return () => (
      <VxeGridWrap
        class="admin-list-table"
        columns={resolvedColumns.value}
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
