import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import EmptyState from '@/components/EmptyState';
import { emptyStateClass, tableBodyClass, tableWrapClass } from '@/style/detail-layout';

/**
 * 详情页 / 详情弹框共用的表格外壳：与列表页同一套扁平样式，
 * 详情页里撑满剩余高度，弹框里用 height 固定高度。
 */
export default defineComponent({
  name: 'DetailGridPanel',
  props: {
    columns: { type: Array as PropType<ITableColumn[]>, required: true },
    data: { type: Array as PropType<Record<string, any>[]>, required: true },
    loading: { type: Boolean, default: false },
    hint: { type: String, default: '' },
    /** 弹框内的固定高度；不传则撑满父级剩余高度（详情页） */
    height: { type: [Number, String] as PropType<number | string>, default: undefined },
    /** 详情页用 24px 横向内边距对齐分区标题；弹框内关掉 */
    padded: { type: Boolean, default: true },
    rowHeight: { type: Number, default: 44 },
  },
  setup(props, { slots }) {
    const rootClass = () => (props.padded ? tableBodyClass : 'flex min-h-0 flex-col');
    const heightStyle = () =>
      props.height == null
        ? undefined
        : { height: typeof props.height === 'number' ? `${props.height}px` : props.height };

    return () => (
      <div class={rootClass()} style={heightStyle()}>
        {props.data.length === 0 && !props.loading ? (
          <div class={emptyStateClass} style={heightStyle()}>
            <EmptyState description={props.hint} />
          </div>
        ) : (
          <div class={tableWrapClass}>
            <VxeGridWrap
              class="admin-detail-table"
              columns={props.columns}
              data={props.data}
              loading={props.loading}
              autoHeight
              options={{ border: false, height: '100%', minHeight: 0, rowConfig: { height: props.rowHeight } }}
            >
              {{
                default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                  <TableGrid
                    columns={dynamicColumns}
                    tableData={dynamicData}
                    gridOptions={dynamicOptions}
                    v-slots={slots}
                  />
                ),
              }}
            </VxeGridWrap>
          </div>
        )}
      </div>
    );
  },
});
