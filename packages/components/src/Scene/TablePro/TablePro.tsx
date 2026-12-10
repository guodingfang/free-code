import { defineComponent, computed } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGridWrap, TableGrid } from '@free-code/plugins/vxe-grid';
import { extractListStrict } from '../shared/apiData';
import { resolveItemVisible } from '../../Charts/utils';
import { makeEmptyCellFormatter, needsEmptyCellFormatter, resolveEmptyCellText } from './emptyCell';
import { resolveVirtualYConfig } from './virtualScroll';

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const { id, type, componentRef } = props;

    // 表格配置
    const tableProps = computed(() => props.config?.props ?? {});

    const tableData = computed(() => {
      const source = tableProps.value.data;
      const dataField = (tableProps.value.dataField || '') as string;
      return extractListStrict(source, dataField || undefined) ?? [];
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

    /** 空单元格占位符：留空表示不显示，也就不挂 formatter */
    const emptyCellText = computed(() => resolveEmptyCellText(tableProps.value.emptyCellText));

    // 兜底最小列宽：列里没配 minWidth 时套用；非正数 / 空值视为未配置
    const fallbackMinWidth = computed(() => {
      const value = Number(tableProps.value.fallbackMinWidth);
      return Number.isFinite(value) && value > 0 ? value : undefined;
    });

    // 原始列配置：visible: false 映射为 hidden: true（VxeGridWrap 按 hidden 过滤）。
    // 显隐走与其他 Scene 组件同一个三态判定：列上的静态开关优先于接口 configField，
    // 否则用户在画布上手动打开的列会被接口数据压回去。
    const rawColumns = computed(() => {
      // 结构脚本理论上只会产出数组（非数组已在 resolveConfig 回落），这里再兜一层防止页面数据被手改；
      // null / 标量项来自用户脚本，不能让它们进到投影里抛错
      const columns = Array.isArray(tableProps.value.columns)
        ? tableProps.value.columns.filter((column: any) => column && typeof column === 'object')
        : [];
      const config = configFieldData.value;
      const placeholder = emptyCellText.value;
      return columns.map((column: any) => {
        const columnConfig = config && typeof config === 'object' ? config[column.field] : undefined;
        const needsPlaceholder = needsEmptyCellFormatter(column, placeholder);
        return {
          field: column.field,
          title: column.title,
          width: column.width || undefined,
          // 列自己的最小列宽优先，没配才吃兜底值
          minWidth: column.minWidth || fallbackMinWidth.value || undefined,
          align: column.align || 'left',
          sortable: column.sortable || false,
          fixed: column.fixed || undefined,
          type: column.type || undefined,
          hidden: !resolveItemVisible(column, columnConfig),
          ...(needsPlaceholder ? { formatter: makeEmptyCellFormatter(placeholder) } : {}),
        };
      });
    });

    // 设了高度时必须告诉 vxe（height: 'auto'），否则表体按内容撑开、不出现滚动条。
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

    /**
     * 虚拟滚动：交给 vxe 的 `virtualYConfig`。
     *
     * `hasHeight` 与下面传给 vxe 的 height/maxHeight 同源；没有高度时 vxe 会报错且不虚拟化，
     * 这里干脆不挂这个 prop。
     */
    const virtualYConfig = computed(() =>
      resolveVirtualYConfig({
        enabled: tableProps.value.virtualScroll,
        threshold: tableProps.value.virtualScrollThreshold,
        hasHeight: Boolean(containerHeight.value || containerMaxHeight.value || tableProps.value.height),
        hasExpandColumn: rawColumns.value.some((column: any) => column.type === 'expand'),
      }),
    );

    const gridOptions = computed(() => ({
      border: tableProps.value.border !== false,
      stripe: tableProps.value.stripe !== false,
      showHeader: tableProps.value.showHeader !== false,
      size: tableProps.value.size ?? 'medium',
      height: tableProps.value.height || (containerHeight.value ? 'auto' : undefined),
      maxHeight:
        tableProps.value.maxHeight || (containerHeight.value ? undefined : containerMaxHeight.value) || undefined,
      emptyText: tableProps.value.emptyText ?? '暂无数据',
      ...(virtualYConfig.value ? { virtualYConfig: virtualYConfig.value } : {}),
      rowConfig: {
        keyField: tableProps.value.rowKey ?? 'id',
        isHover: tableProps.value.rowHover === true,
      },
      columnConfig: {
        resizable: tableProps.value.columnResizable === true,
      },
    }));

    const loading = computed(() => tableProps.value.loading || false);
    const tableError = computed(() => props.config?.props?.error ?? null);

    return () => (
      <div ref={componentRef} data-id={id} data-type={type} style={props.config?.style}>
        <VxeGridWrap
          columns={rawColumns.value}
          data={tableData.value}
          options={gridOptions.value}
          loading={loading.value}
          autoHeight={tableProps.value.autoHeight === true}
          emptyText={tableProps.value.emptyText ?? '暂无数据'}
          rowAnimation={tableProps.value.rowAnimation === true}
          loadingSkeleton={tableProps.value.loadingSkeleton === true}
          error={tableError.value}
          v-slots={{
            'grid-header': tableProps.value.showSlotHeader ? slots.header : undefined,
            'grid-footer': tableProps.value.showSlotFooter ? slots.footer : undefined,
            default: ({
              dynamicColumns,
              dynamicData,
              dynamicOptions,
              emptyText,
              rowAnimation,
              loadingSkeleton,
              error,
            }: any) => (
              <TableGrid
                columns={dynamicColumns}
                tableData={dynamicData}
                gridOptions={dynamicOptions}
                emptyText={emptyText}
                rowAnimation={rowAnimation}
                loadingSkeleton={loadingSkeleton}
                error={error}
              />
            ),
          }}
        />
      </div>
    );
  },
});
