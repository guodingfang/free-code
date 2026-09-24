import { defineComponent, computed, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGridWrap, TableGrid } from '@free-code/plugins/vxe-grid';

/** 从 apiData 中提取数组：优先 dataField 指定的字段，其次兼容纯数组 */
const extractList = (apiData: any, dataField?: string): any[] | undefined => {
  if (Array.isArray(apiData)) return apiData;
  if (dataField && apiData && typeof apiData === 'object') {
    const value = apiData[dataField];
    if (Array.isArray(value)) return value;
  }
  return undefined;
};

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef } = props;

    // 表格配置
    const tableProps = computed(() => props.config?.props ?? {});

    // 数据源：resolveConfig 将 API 数据注入到 config.props.data（非 config.source）
    // dataField 从该对象中提取数组字段，留空时若本身就是数组则直接使用
    const tableData = computed(() => {
      const source = tableProps.value.data;
      const dataField = (tableProps.value.dataField || '') as string;
      const list = extractList(source, dataField || undefined);
      if (Array.isArray(list)) return list;
      if (Array.isArray(source)) return source;
      return [];
    });

    // configField：从 API 响应对象中提取列配置/显隐控制（可选）
    const configFieldData = computed(() => {
      const source = tableProps.value.data;
      const configField = (tableProps.value.configField || '') as string;
      if (configField && source && typeof source === 'object' && !Array.isArray(source)) {
        return source[configField];
      }
      return undefined;
    });

    // 原始列配置：visible: false 映射为 hidden: true（VxeGridWrap 按 hidden 过滤）
    // configField 返回对象时，按 { [field]: { visible?: boolean } } 控制显隐
    const rawColumns = computed(() => {
      const columns = tableProps.value.columns ?? [];
      const config = configFieldData.value;
      return columns.map((column: any) => {
        const columnConfig = config && typeof config === 'object' ? config[column.field] : undefined;
        return {
          field: column.field,
          title: column.title,
          width: column.width || undefined,
          minWidth: column.minWidth || undefined,
          align: column.align || 'left',
          sortable: column.sortable || false,
          fixed: column.fixed || undefined,
          type: column.type || undefined,
          hidden: columnConfig?.visible === false || column.visible === false,
        };
      });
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
