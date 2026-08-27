import { defineComponent, computed, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGridWrap, TableGrid } from '@free-code/plugins/vxe-grid';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef } = props;

    // 表格配置
    const tableProps = computed(() => props.config?.props ?? {});

    // 数据源: config.source 优先 (API 解析后的数据), 回退到 config.props.data
    const tableData = computed(() => {
      if (props.config?.source) return props.config.source;
      return tableProps.value.data ?? [];
    });

    // 原始列配置：visible: false 映射为 hidden: true（VxeGridWrap 按 hidden 过滤）
    const rawColumns = computed(() => {
      const cols = tableProps.value.columns ?? [];
      return cols.map((col: any) => ({
        field: col.field,
        title: col.title,
        width: col.width || undefined,
        minWidth: col.minWidth || undefined,
        align: col.align || 'left',
        sortable: col.sortable || false,
        fixed: col.fixed || undefined,
        type: col.type || undefined,
        hidden: col.visible === false,
      }));
    });

    // 分页配置
    const pagerConfig = computed<any>(() => ({
      enabled: tableProps.value.showPagination !== false,
      currentPage: 1,
      pageSize: tableProps.value.pageSize ?? 10,
      pageSizes: tableProps.value.pageSizes ?? [10, 20, 50, 100],
      total: tableData.value?.length ?? 0,
      align: tableProps.value.pagerAlign ?? 'right',
      layouts: ['PrevJump', 'PrevPage', 'Number', 'NextPage', 'NextJump', 'Sizes', 'FullJump', 'Total'],
    }));

    const currentPage = ref(1);
    const currentPageSize = ref(pagerConfig.value.pageSize);

    const onPageChange = ({ currentPage: page, pageSize: size }: any) => {
      currentPage.value = page;
      currentPageSize.value = size;
    };

    // VxeGridWrap 的 options：基础表格属性（不含事件）
    const gridOptions = computed(() => ({
      border: tableProps.value.border !== false,
      stripe: tableProps.value.stripe !== false,
      showHeader: tableProps.value.showHeader !== false,
      size: tableProps.value.size ?? 'medium',
      height: tableProps.value.height || undefined,
      maxHeight: tableProps.value.maxHeight || undefined,
      emptyText: tableProps.value.emptyText ?? '暂无数据',
      rowConfig: { keyField: tableProps.value.rowKey ?? 'id' },
      pagerConfig: pagerConfig.value,
    }));

    // 表格事件
    const gridEvents = computed(() => ({
      onPageChange,
    }));

    const loading = computed(() => tableProps.value.loading || false);

    return () => (
      <div ref={componentRef} data-id={id} data-type={type} style={props.config?.style}>
        <VxeGridWrap
          columns={rawColumns.value}
          data={tableData.value}
          options={gridOptions.value}
          loading={loading.value}
          v-slots={{
            'grid-header': tableProps.value.showSlotHeader ? slots.header : undefined,
            'grid-footer': tableProps.value.showSlotFooter ? slots.footer : undefined,
            default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
              <TableGrid
                columns={dynamicColumns}
                tableData={dynamicData}
                gridOptions={dynamicOptions}
                gridEvents={gridEvents.value}
              />
            ),
          }}
        />
      </div>
    );
  },
});
