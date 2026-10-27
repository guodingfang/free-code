import { defineComponent, computed } from 'vue';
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
      // 结构脚本理论上只会产出数组（非数组已在 resolveConfig 回落），这里再兜一层防止页面数据被手改；
      // null / 标量项来自用户脚本，不能让它们进到投影里抛错
      const columns = Array.isArray(tableProps.value.columns)
        ? tableProps.value.columns.filter((column: any) => column && typeof column === 'object')
        : [];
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

    // VxeGridWrap 的 options：基础表格属性（不含事件）
    //
    // 「样式」面板里给组件设了高度时，vxe 必须知道这个高度，否则它按内容撑开表体、
    // 溢出到容器之外（容器 height 生效了，但表格自己不滚，看起来就是内容超出、没有滚动条）。
    // 此时把 vxe 的 height 设成 'auto'：vxe 会把 `.vxe-grid` 撑到 100%，
    // 表体（.vxe-table--body-wrapper）在内部滚动，表头保持可见。
    const containerHeight = computed(() => {
      const value = (props.config?.style as Record<string, any> | undefined)?.height;
      if (typeof value === 'number') return value > 0 ? value : undefined;
      if (typeof value === 'string' && value && value !== 'auto') return value;
      return undefined;
    });

    // 只设了 max-height 时把同一个值交给 vxe：让 vxe 自己判断「内容超过才滚」。
    // 注意 'none' / 'auto' 不是可滚动约束，不能传给 vxe。
    const containerMaxHeight = computed(() => {
      const value = (props.config?.style as Record<string, any> | undefined)?.maxHeight;
      if (typeof value === 'number') return value > 0 ? value : undefined;
      if (typeof value === 'string' && value && value !== 'none' && value !== 'auto') return value;
      return undefined;
    });

    const gridOptions = computed(() => ({
      border: tableProps.value.border !== false,
      stripe: tableProps.value.stripe !== false,
      showHeader: tableProps.value.showHeader !== false,
      size: tableProps.value.size ?? 'medium',
      height: tableProps.value.height || (containerHeight.value ? 'auto' : undefined),
      maxHeight:
        tableProps.value.maxHeight || (containerHeight.value ? undefined : containerMaxHeight.value) || undefined,
      emptyText: tableProps.value.emptyText ?? '暂无数据',
      rowConfig: { keyField: tableProps.value.rowKey ?? 'id' },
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
              <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions} />
            ),
          }}
        />
      </div>
    );
  },
});
