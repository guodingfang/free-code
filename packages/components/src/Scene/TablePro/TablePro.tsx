import { defineComponent, computed } from 'vue';
import type { ComponentType, TableActionButton } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { VxeGridWrap, TableGrid } from '@free-code/plugins/vxe-grid';
import { ElButton, ElMessageBox } from 'element-plus';
import { buildExpressionContext, useDataStore } from '@free-code/store';
import { resolveExpressions, runStructureScript } from '@free-code/utils';
import { runActions } from '../../events/dispatcher';
import { extractListStrict } from '../shared/apiData';
import { resolveItemVisible } from '../../Charts/utils';
import { resolveEmptyCellText } from './emptyCell';
import { buildSpanMethod } from './mergeCells';
import { sliceByPage } from './paging';
import { resolveVirtualYConfig } from './virtualScroll';
import {
  actionCellClass,
  hasSelectionColumn,
  pickSelectedIds,
  readActionButtons,
  projectColumns,
  readSelectionVar,
  walkColumns,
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
      const rows = extractListStrict(source, dataField || undefined) ?? [];
      return applyRowsScript(rows);
    });

    /**
     * 行数据脚本：把接口返回的嵌套结构拍平成普通字段。
     *
     * 动态表（结算报表的月结算单）的值放在 `chargeMap["01_xxx"][0]` 这类嵌套里，
     * 列只能靠 formatter / 取值路径去取，而 vxe 对「脚本重算后的列」不一定重新应用这些钩子。
     * 先把行拍平成扁平字段，列就退化成普通的 `field` —— 不依赖任何渲染钩子。
     */
    const applyRowsScript = (rows: any[]): any[] => {
      const source = String(tableProps.value.rowsScript ?? '').trim();
      if (!source || tableProps.value.rowsScriptEnabled === false) return rows;
      const { value, error } = runStructureScript(source, {
        vars: variableStore.values,
        apis: buildExpressionContext(dataStore.states).apis,
        data: tableProps.value.data,
        rows: [...rows],
        base: rows,
        props: tableProps.value,
      });
      if (error) {
        console.warn('[TablePro] 行数据脚本执行失败，按原始数据渲染', error);
        return rows;
      }
      return Array.isArray(value) ? value : rows;
    };

    /**
     * 前端分页：接口一次返回全量、由「分页」组件切页时用（目标项目的 fx-table 就是这么做的）。
     *
     * `pagingVar` 指向分页组件写的当前页变量；没配它或 `pageSize` 非法就不切，行为与之前一致。
     */
    const pagedData = computed(() => {
      const rows = tableData.value;
      const pageSize = Number(tableProps.value.pageSize) || 0;
      const pagingVar = String(tableProps.value.pagingVar || '').trim();
      if (!pageSize || !pagingVar) return rows;
      const current = (variableStore.values as Record<string, any>)[pagingVar];
      return sliceByPage(rows, pageSize, current);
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
    const rawColumns = computed(() =>
      projectColumns({
        columns: tableProps.value.columns,
        config: configFieldData.value,
        emptyCellPlaceholder: emptyCellText.value,
        fallbackMinWidth: fallbackMinWidth.value,
        // 显隐走与其他 Scene 组件同一个三态判定：列上的静态开关优先于接口 configField，
        // 否则用户在画布上手动打开的列会被接口数据压回去
        isVisible: (column: any, columnConfig: any) => resolveItemVisible(column, columnConfig),
      }),
    );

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
      // 与 dispatcher 同口径：整个上下文 + $event
      void runActions(actions, { ...buildExpressionContext(dataStore.states), $event: { row, index } } as any);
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
      // 遍历整棵树：多级表头下操作列可能挂在子列里
      walkColumns(rawColumns.value, (column: any) => {
        const slotName = column.slots?.default;
        if (!slotName || !readActionButtons(column).length) return;
        slotsMap[slotName] = (params: any) =>
          renderActionCell(
            column,
            params?.row ?? params?.record ?? params?.$row ?? {},
            params?.$rowIndex ?? params?.rowIndex ?? 0,
          );
      });
      return slotsMap;
    });

    /** 合并单元格：按当前页数据算跨度（跨页合并会让分页后的表格对不上） */
    const spanMethod = computed(() => buildSpanMethod(rawColumns.value, () => pagedData.value));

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
      // 合并单元格：只在有列配了 mergeSame 时才挂，没配就完全不参与 vxe 的渲染分支
      ...(spanMethod.value ? { spanMethod: spanMethod.value } : {}),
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

    /**
     * 列结构签名。
     *
     * vxe 只在列定义「看起来变了」时重建；脚本重算出来的列（结构脚本按接口数据生成）
     * 与上一次的长相相同、只是多带/换了 formatter / 取值路径时，vxe 不会重新应用，
     * 表现就是「表头更新了、单元格还按旧规则渲染」。签名变化时换 key 强制重建。
     */
    const columnsSignature = computed(() => {
      const parts: string[] = [];
      const walk = (list: any, depth: number) => {
        (Array.isArray(list) ? list : []).forEach((column: any) => {
          parts.push(`${depth}:${column?.field ?? ''}/${column?.title ?? ''}`);
          if (Array.isArray(column?.children)) walk(column.children, depth + 1);
        });
      };
      walk(rawColumns.value, 0);
      return parts.join('|');
    });

    const loading = computed(() => tableProps.value.loading || false);
    const tableError = computed(() => props.config?.props?.error ?? null);

    return () => (
      <div ref={componentRef} data-id={id} data-type={type} style={props.config?.style}>
        <VxeGridWrap
          key={columnsSignature.value}
          columns={rawColumns.value}
          data={pagedData.value}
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
