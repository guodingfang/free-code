import { defineComponent, computed } from 'vue';
import type { ComponentType, TableActionButton } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGridWrap, TableGrid } from '@free-code/plugins/vxe-grid';
import { ElButton, ElMessageBox } from 'element-plus';
import { buildExpressionContext, useDataStore } from '@free-code/store';
import { resolveExpressions } from '@free-code/utils';
import { runActions } from '../../events/dispatcher';
import { extractListStrict } from '../shared/apiData';
import { resolveItemVisible } from '../../Charts/utils';
import { makeEmptyCellFormatter, needsEmptyCellFormatter, resolveEmptyCellText } from './emptyCell';
import { resolveVirtualYConfig } from './virtualScroll';
import {
  actionCellClass,
  hasSelectionColumn,
  pickSelectedIds,
  readActionButtons,
  readSelectionVar,
  resolveColumnCapabilities,
} from './tableActions';
import { useVariableStore } from '@free-code/store';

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
      const projected = columns.map((column: any) => {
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
          // 这两个字段不是 vxe 原生列属性，得显式带过去：投影是白名单，漏了就等于没配
          ...(column.actionButtons ? { actionButtons: column.actionButtons } : {}),
          ...(column.enum === true ? { enum: true, enumOptions: column.enumOptions ?? column.dict } : {}),
        };
      });
      // 操作列要在投影之后处理：它需要覆盖 field / slots / width，且不能被空值 formatter 抢走渲染
      return resolveColumnCapabilities(projected);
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

    const dataStore = useDataStore();

    /**
     * 动作上下文：与组件事件同一套（`$event` + apis + vars）。
     * 操作列需要「当前行」，所以 `$event` 给 `{ row, index }`，动作参数里写 `{{ $event.row.xxx }}`。
     */
    const runRowActions = (actions: TableActionButton['actions'], row: any, index: number) => {
      if (!actions?.length) return;
      const { apis, vars } = buildExpressionContext(dataStore.states);
      void runActions(actions, { apis, vars, $event: { row, index } });
    };

    /** 行级禁用：表达式求值失败按「可用」处理，避免写错一个表达式把整列锁死 */
    const isButtonDisabled = (button: TableActionButton, row: any, index: number): boolean => {
      if (!button.disabledWhen) return false;
      try {
        const value = resolveExpressions(`{{ ${button.disabledWhen} }}`, {
          ...buildExpressionContext(dataStore.states),
          $event: { row, index },
        });
        return Boolean(value);
      } catch {
        return false;
      }
    };

    const onActionClick = async (button: TableActionButton, row: any, index: number) => {
      if (button.confirmText) {
        const ok = await ElMessageBox.confirm(button.confirmText, '操作确认', {
          type: 'warning',
          confirmButtonText: '确定',
          cancelButtonText: '取消',
        })
          .then(() => true)
          .catch(() => false);
        if (!ok) return;
      }
      runRowActions(button.actions, row, index);
    };

    /** 操作列的按钮组；一个插槽对应一列（列序号在插槽名里） */
    const renderActionCell = (column: any, row: any, index: number) => {
      const buttons = readActionButtons(column);
      return (
        <span class={actionCellClass}>
          {buttons.map((button, buttonIndex) => (
            <ElButton
              key={buttonIndex}
              link={button.link !== false}
              type={(button.type || 'primary') as any}
              disabled={isButtonDisabled(button, row, index)}
              onClick={() => void onActionClick(button, row, index)}
            >
              {button.label}
            </ElButton>
          ))}
        </span>
      );
    };

    /** 勾选结果写入的页面变量（表级配置）；留空只显示勾选 */
    const selectionVar = computed(() => readSelectionVar(tableProps.value));
    const variableStore = useVariableStore();

    /** 勾选列由用户在「列类型」里选出来（type: 'checkbox'），不自动加列 */
    const showSelection = computed(() => hasSelectionColumn(rawColumns.value));

    /** 勾选变化 → 写页面变量（存 id 数组，供工具栏的「批量删除」等动作引用） */
    const writeSelection = (rows: any[]) => {
      if (!selectionVar.value) return;
      variableStore.setValue(selectionVar.value, pickSelectedIds(rows, String(tableProps.value.rowKey || 'id')));
    };

    const selectionEvents = computed(() => {
      if (!showSelection.value) return {};
      return {
        onCheckboxChange: ({ records }: any) => writeSelection(records ?? []),
        onCheckboxAll: ({ records }: any) => writeSelection(records ?? []),
      };
    });

    /**
     * 生成 vxe 需要的列插槽。
     *
     * 键直接读列上的 `slots.default`（由 resolveColumnCapabilities 写好），不再自己重算下标 ——
     * 列在上游被过滤过，外部下标与投影后下标可能不等，重算会对错列。
     */
    const actionSlots = computed(() => {
      const slotsMap: Record<string, (params: any) => any> = {};
      rawColumns.value.forEach((column: any) => {
        const slotName = column.slots?.default;
        if (!slotName || !readActionButtons(column).length) return;
        slotsMap[slotName] = (params: any) =>
          renderActionCell(column, params?.row, params?.$rowIndex ?? params?.rowIndex ?? 0);
      });
      return slotsMap;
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
      ...(virtualYConfig.value ? { virtualYConfig: virtualYConfig.value } : {}),
      // 勾选行高亮：不给底色时勾了看不出选了哪几行（功能反馈，不是装饰）
      ...(showSelection.value ? { checkboxConfig: { highlight: true } } : {}),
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
          gridEvents={selectionEvents.value}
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
              gridEvents,
            }: any) => (
              <TableGrid
                columns={dynamicColumns}
                tableData={dynamicData}
                gridOptions={dynamicOptions}
                emptyText={emptyText}
                rowAnimation={rowAnimation}
                loadingSkeleton={loadingSkeleton}
                error={error}
                gridEvents={gridEvents}
                v-slots={actionSlots.value}
              />
            ),
          }}
        />
      </div>
    );
  },
});
