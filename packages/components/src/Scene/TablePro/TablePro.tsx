import { defineComponent, computed, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGrid } from 'vxe-table';
import 'vxe-table/lib/style.css';
import 'vxe-pc-ui/lib/style.css';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    const { id, type, componentRef } = props;

    // 表格配置
    const tableProps = computed(() => props.config?.props ?? {});

    // 数据源: config.source 优先 (API 解析后的数据), 回退到 config.props.data
    const tableData = computed(() => {
      if (props.config?.source) return props.config.source;
      return tableProps.value.data ?? [];
    });

    // 从配置构建 vxe-grid 列定义
    const gridColumns = computed(() => {
      const cols = tableProps.value.columns ?? [];
      return cols
        .filter((col: any) => col.visible !== false)
        .map((col: any) => ({
          field: col.field,
          title: col.title,
          width: col.width || undefined,
          minWidth: col.minWidth || undefined,
          align: col.align || 'left',
          sortable: col.sortable || false,
          fixed: col.fixed || undefined,
          type: col.type || undefined,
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

    return () => (
      <div ref={componentRef} data-id={id} data-type={type} style={props.config?.style}>
        <VxeGrid
          border={tableProps.value.border !== false}
          stripe={tableProps.value.stripe !== false}
          showHeader={tableProps.value.showHeader !== false}
          size={tableProps.value.size ?? 'medium'}
          height={tableProps.value.height || undefined}
          maxHeight={tableProps.value.maxHeight || undefined}
          loading={tableProps.value.loading || false}
          emptyText={tableProps.value.emptyText ?? '暂无数据'}
          row-config={{ keyField: tableProps.value.rowKey ?? 'id' }}
          columns={gridColumns.value}
          data={tableData.value}
          pagerConfig={pagerConfig.value}
          onPageChange={onPageChange}
        />
      </div>
    );
  },
});
