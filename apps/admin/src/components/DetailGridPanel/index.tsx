import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import EmptyState from '@/components/EmptyState';
import { emptyStateClass, tableBodyClass, tableWrapClass } from '@/style/detail-layout';

/** 详情页表格类分区共用外壳：撑满剩余高度，空数据时给引导文案 */
export default defineComponent({
  name: 'DetailGridPanel',
  props: {
    columns: { type: Array as PropType<ITableColumn[]>, required: true },
    data: { type: Array as PropType<Record<string, any>[]>, required: true },
    loading: { type: Boolean, default: false },
    hint: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={tableBodyClass}>
        {props.data.length === 0 && !props.loading ? (
          <div class={emptyStateClass}>
            <EmptyState description={props.hint} />
          </div>
        ) : (
          <div class={tableWrapClass}>
            <VxeGridWrap
              columns={props.columns}
              data={props.data}
              loading={props.loading}
              autoHeight
              options={{ height: '100%', minHeight: 0 }}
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
