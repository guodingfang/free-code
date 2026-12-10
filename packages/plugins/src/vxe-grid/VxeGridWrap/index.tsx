import { defineComponent } from 'vue';
import type { VxeTableProps } from 'vxe-table';
import type { ITableColumn } from '../types';
import { bodyCss, contentCss, dotCss, footerCss, headerCss, wrapCss } from '../styles';
import { useGridColumns } from './composables/useGridColumns';
import { useGridLayout } from './composables/useGridLayout';

export default defineComponent({
  name: 'VxeGridWrap',
  props: {
    columns: { type: Array as () => ITableColumn[], default: () => [] },
    data: { type: Array as () => Record<string, any>[], default: () => [] },
    options: { type: Object as () => Omit<VxeTableProps, 'Columns' | 'Data'>, default: () => ({}) },
    headerPadding: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    autoHeight: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无数据' },
    rowAnimation: { type: Boolean, default: false },
    loadingSkeleton: { type: Boolean, default: false },
    error: { type: [Object, String], default: null },
    /** vxe 事件（如勾选 checkbox-change）；TableGrid 会原样展开到 VxeGrid 上 */
    gridEvents: { type: Object as () => Record<string, any>, default: () => ({}) },
  },
  setup(props, { slots }) {
    const layout = useGridLayout();
    const columns = useGridColumns(props, () => layout.gridContentHeight.value);

    return () => (
      <div class={[wrapCss, dotCss]}>
        {slots['grid-header'] && (
          <div class={headerCss} style={{ padding: props.headerPadding }}>
            {slots['grid-header']()}
          </div>
        )}

        <div class={bodyCss}>
          <div ref={layout.gridContentRef} class={contentCss} style={layout.contentStyle.value}>
            {slots.default?.({
              dynamicColumns: columns.dynamicColumns.value,
              dynamicData: columns.dynamicData.value,
              dynamicOptions: columns.dynamicOptions.value,
              emptyText: props.emptyText,
              rowAnimation: props.rowAnimation,
              loadingSkeleton: props.loadingSkeleton,
              error: props.error,
              gridEvents: props.gridEvents,
            })}
          </div>

          {slots['grid-footer'] && (
            <div ref={layout.gridFooterRef} class={footerCss}>
              {slots['grid-footer']()}
            </div>
          )}
        </div>
      </div>
    );
  },
});
