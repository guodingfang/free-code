import {
  defineComponent,
  PropType,
  ref,
  computed,
  watch,
  nextTick,
  onBeforeUnmount,
  onMounted,
  CSSProperties,
} from 'vue';
import { getBoundingClientRect } from '@/utils/editor';
import { confirmDelete } from '@/utils/confirm';
import { ElMessageBox } from 'element-plus';
import { useDataStore, useEditorStore } from '@free-code/store';
import { resolveConfig } from '@free-code/components/core';
import {
  applyChartView,
  applyColumnView,
  columnKeysOf,
  columnsHiddenIndexes,
  gridKeysOf,
  gridsHiddenIndexes,
  seriesKeysOf,
} from '@free-code/utils';
import type { ChartGridView, TableColumnView } from '@free-code/types';
import { IconButton } from '@free-code/ui';
import { ArrowUp, ArrowDown, Copy, ListTree, Sparkles, Trash2 } from '@free-code/icons';
import {
  CanvasOrderPanel,
  CanvasToolBar,
  chartOrderSections,
  columnOrderRows,
  listKeysOf,
  listRows,
  orderableListsOf,
  type AnchorBounds,
  type AnchorRect,
  type OrderableListDef,
} from '@free-code/ui/src/CanvasTool';
import { hasSortableSeries } from '@/utils/chartSeries';
import { SortableRow } from '@/components/SortableRow';
import { tableColumnRows } from '@/utils/tableColumns';
import './index.scss';

type ElementRect = { width?: number; height?: number; top?: number; left?: number };

/**
 * overlay 的 style 尺寸必须带 px：getBoundingClientRect 是纯数值，直接赋值会被浏览器丢弃。
 */
const toPixelStyle = (rect: ElementRect): CSSProperties => {
  if (rect.width == null) return {};
  return {
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    top: `${rect.top}px`,
    left: `${rect.left}px`,
  };
};

export default defineComponent({
  props: {
    hoverTarget: {
      type: Object as PropType<HTMLElement | null>,
      default: null,
    },
  },
  setup(props) {
    const editorStore = useEditorStore();

    // 弹框 / 抽屉层是页面级编辑对象（选中它只为让右侧面板显示层设置），
    // 它本身不是组件树节点，上移 / 复制 / 删除这些操作对它都无意义
    const isLayerSelected = computed(() => editorStore.selectedElement?.type === 'Overlay');
    const showSelectedBox = computed(() => Boolean(editorStore.selectedElement) && !isLayerSelected.value);

    const dataStore = useDataStore();

    /**
     * 结构脚本**产出**后的 props（不含展示覆盖）。
     *
     * 脚本启用时 `config.props.columns / grids` 只是脚本的输入，拿它展示会和画布对不上。
     * 必须剥离 `displayOverride` 再解析：`resolveConfig` 会应用它，否则外面再应用一次就成了双重排序。
     */
    const scriptedProps = computed<Record<string, any> | null>(() => {
      const entry = editorStore.selectElementMap;
      const raw = (entry?.config?.props as Record<string, any> | undefined) ?? null;
      if (!entry?.config) return null;
      const hasScript =
        (Boolean(String(raw?.columnsScript ?? '').trim()) && raw?.columnsScriptEnabled !== false) ||
        (Boolean(String(raw?.gridsScript ?? '').trim()) && raw?.gridsScriptEnabled !== false);
      if (!hasScript) return raw;
      const { displayOverride: _ignored, ...configWithoutView } = entry.config;
      try {
        const resolved = resolveConfig({ ...entry, config: configWithoutView }, dataStore as any);
        return (resolved?.props as Record<string, any>) ?? raw;
      } catch {
        return raw;
      }
    });

    /** 脚本是否接管：决定拖动写「原 props」还是写「展示覆盖」 */
    const tableScriptActive = computed(() => {
      const props = editorStore.selectElementMap?.config?.props as Record<string, any> | undefined;
      return Boolean(String(props?.columnsScript ?? '').trim()) && props?.columnsScriptEnabled !== false;
    });

    const chartScriptActive = computed(() => {
      const props = editorStore.selectElementMap?.config?.props as Record<string, any> | undefined;
      return Boolean(String(props?.gridsScript ?? '').trim()) && props?.gridsScriptEnabled !== false;
    });

    const tableViewValue = computed<TableColumnView | undefined>(
      () => editorStore.selectElementMap?.config?.displayOverride?.table,
    );
    const chartViewValue = computed<ChartGridView | undefined>(
      () => editorStore.selectElementMap?.config?.displayOverride?.chart,
    );

    /**
     * 面板展示的列表：脚本接管时是「产出 + 顺序/固定覆盖」。
     *
     * **不传 hidden**：那一层会把隐藏项直接滤掉，面板里就再也点不回来了；
     * 隐藏态交给 `columnsHiddenIndexes / gridsHiddenIndexes` 转成行上的灰态。
     */
    const shownColumns = computed<any[]>(() =>
      tableScriptActive.value
        ? applyColumnView(scriptedProps.value?.columns, {
            order: tableViewValue.value?.order,
            fixed: tableViewValue.value?.fixed,
          })
        : ((scriptedProps.value?.columns as any[]) ?? []),
    );
    const shownGrids = computed<any[]>(() => {
      if (!chartScriptActive.value) return (scriptedProps.value?.grids as any[]) ?? [];
      const view = chartViewValue.value;
      return applyChartView(scriptedProps.value?.grids, {
        ...(view?.gridOrder ? { gridOrder: view.gridOrder } : {}),
        ...(view?.seriesOrder ? { seriesOrder: view.seriesOrder } : {}),
      });
    });

    /** 面板行上的隐藏态（下标） */
    const hiddenColumnIndexes = computed(() => columnsHiddenIndexes(shownColumns.value, tableViewValue.value));
    const hiddenGridIndexes = computed(() => gridsHiddenIndexes(shownGrids.value, chartViewValue.value));

    const selectedType = computed(() => editorStore.selectedElement?.type ?? '');

    /** 当前选中组件里所有值得给入口的「内部有序列表」（注册表驱动，新增组件不用改这里） */
    const orderableDefs = computed<OrderableListDef[]>(() => orderableListsOf(selectedType.value, scriptedProps.value));

    /** 当前打开的是哪个列表：'' = 收起；'chart' = 图表多节；其余是注册表里的 key */
    const activeOrderKey = ref('');

    const activeListDef = computed(() => orderableDefs.value.find((def) => def.key === activeOrderKey.value));

    /**
     * 扁平列表面板行：表格列在脚本接管时要叠加「顺序/固定」覆盖，其余直接读 props。
     *
     * 都不传 hidden（会滤掉隐藏项，面板里就点不回来了），隐藏态用行上的 visible 表示。
     */
    const activeListRows = computed(() => {
      const def = activeListDef.value;
      if (!def) return [];
      if (def.key === 'table' && tableScriptActive.value) {
        return listRows(def, {
          [def.prop]: applyColumnView(scriptedProps.value?.columns, {
            order: tableViewValue.value?.order,
            fixed: tableViewValue.value?.fixed,
          }),
        });
      }
      return listRows(def, scriptedProps.value);
    });

    /** ChartPro 且至少一个图表有 ≥2 个系列时才给排序入口 */
    const chartProps = computed<Record<string, any> | null>(() => {
      if (editorStore.selectedElement?.type !== 'ChartPro') return null;
      const props = scriptedProps.value;
      if (!props || !hasSortableSeries(props.grids)) return null;
      return props as Record<string, any>;
    });

    /** TablePro 且列数 ≥2 才给列排序入口（单列没有顺序可言） */
    const tableProps = computed<Record<string, any> | null>(() => {
      if (editorStore.selectedElement?.type !== 'TablePro') return null;
      const props = scriptedProps.value;
      if (!props || columnOrderRows(props.columns).length < 2) return null;
      return props as Record<string, any>;
    });

    /** 同一时间只可能打开一个列表（选中项唯一） */
    const closeOrderPanel = () => (activeOrderKey.value = '');

    /** 点同一个图标收起、点另一个切换 */
    const toggleOrderPanel = (key: string) => {
      activeOrderKey.value = activeOrderKey.value === key ? '' : key;
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeOrderKey.value) closeOrderPanel();
    };
    window.addEventListener('keydown', onKeydown);
    onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

    /** 在展示顺序上挪一位，返回整份键顺序 */
    const moveKeys = (keys: string[], from: number, to: number): string[] => {
      if (from === to || from < 0 || to < 0 || from >= keys.length || to >= keys.length) return keys;
      const next = [...keys];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    };

    /** 写列覆盖（整体替换）；只由调用方在 `capture*Drag` 之后调用 */
    const writeTableView = (mutate: (next: TableColumnView, columns: any[]) => void) => {
      const elementId = editorStore.selectedElement?.id;
      const columns = shownColumns.value;
      if (!elementId || !columns.length) return;
      const next: TableColumnView = {
        order: [...(tableViewValue.value?.order ?? columnKeysOf(columns))],
        hidden: [...(tableViewValue.value?.hidden ?? [])],
        fixed: { ...(tableViewValue.value?.fixed ?? {}) },
      };
      mutate(next, columns);
      editorStore.setTableView(elementId, next);
    };

    const writeChartView = (mutate: (next: ChartGridView, grids: any[]) => void) => {
      const elementId = editorStore.selectedElement?.id;
      const grids = shownGrids.value;
      if (!elementId || !grids.length) return;
      const next: ChartGridView = {
        gridOrder: [...(chartViewValue.value?.gridOrder ?? gridKeysOf(grids))],
        seriesOrder: { ...(chartViewValue.value?.seriesOrder ?? {}) },
        hidden: { ...(chartViewValue.value?.hidden ?? {}) },
      };
      mutate(next, grids);
      editorStore.setChartView(elementId, next);
    };

    /** 脚本接管时写覆盖；未接管走原路径（直接改 props，画布即时生效） */
    const reorderSeries = (gridIndex: number, from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!chartScriptActive.value) {
        editorStore.reorderChartSeries(elementId, gridIndex, from, to);
        return;
      }
      writeChartView((next, grids) => {
        const grid = grids[gridIndex];
        const gridKey = gridKeysOf(grids)[gridIndex];
        if (!grid || !gridKey) return;
        next.seriesOrder = { ...next.seriesOrder, [gridKey]: moveKeys(seriesKeysOf(grid.series ?? []), from, to) };
      });
    };

    const toggleSeriesVisible = (gridIndex: number, seriesIndex: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!chartScriptActive.value) {
        editorStore.toggleChartSeriesVisible(elementId, gridIndex, seriesIndex);
        return;
      }
      writeChartView((next, grids) => {
        const grid = grids[gridIndex];
        const gridKey = gridKeysOf(grids)[gridIndex];
        if (!grid || !gridKey) return;
        const key = seriesKeysOf(grid.series ?? [])[seriesIndex];
        if (!key) return;
        const current = next.hidden?.[gridKey] ?? [];
        next.hidden = {
          ...next.hidden,
          [gridKey]: current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
        };
      });
    };

    const reorderGrids = (from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!chartScriptActive.value) {
        editorStore.reorderChartGrids(elementId, from, to);
        return;
      }
      writeChartView((next, grids) => {
        next.gridOrder = moveKeys(gridKeysOf(grids), from, to);
      });
    };

    /**
     * 扁平列表拖动：表格列传 true 走「脚本 + 展示覆盖」那条路，
     * 其余列表（数据项 / 描述条目 / 步骤…）没有脚本覆盖它们，直接改 props。
     */
    const reorderFlat = (def: OrderableListDef, from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (def.key === 'table') {
        reorderColumns(from, to);
        return;
      }
      editorStore.captureTableColumnsDrag();
      editorStore.reorderPropList(elementId, def.prop, from, to);
    };

    const toggleFlatVisible = (def: OrderableListDef, index: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (def.key === 'table') {
        toggleColumnVisible(index);
        return;
      }
      editorStore.togglePropListItemVisible(elementId, def.prop, index);
    };

    const reorderColumns = (from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!tableScriptActive.value) {
        editorStore.reorderTableColumns(elementId, from, to);
        return;
      }
      writeTableView((next, columns) => {
        next.order = moveKeys(columnKeysOf(columns), from, to);
      });
    };

    const toggleColumnFixed = (index: number, fixed: 'left' | 'right') => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!tableScriptActive.value) {
        editorStore.setTableColumnFixed(elementId, index, fixed);
        return;
      }
      writeTableView((next, columns) => {
        const key = columnKeysOf(columns)[index];
        if (!key) return;
        next.fixed = { ...next.fixed, [key]: next.fixed?.[key] === fixed ? '' : fixed };
      });
    };

    const toggleColumnVisible = (index: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      if (!tableScriptActive.value) {
        editorStore.toggleTableColumnVisible(elementId, index);
        return;
      }
      writeTableView((next, columns) => {
        const key = columnKeysOf(columns)[index];
        if (!key) return;
        const current = next.hidden ?? [];
        next.hidden = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
      });
    };

    const selectedRect = ref<ElementRect>({});
    const hoverRect = ref<ElementRect>({});
    const selectedStyle = computed(() => toPixelStyle(selectedRect.value));
    const hoverStyle = computed(() => toPixelStyle(hoverRect.value));

    watch(
      () => props.hoverTarget,
      () => {
        hoverRect.value = props.hoverTarget ? (getBoundingClientRect(props.hoverTarget) as ElementRect) : {};
      },
    );

    watch(
      () => [editorStore.selectedElement, editorStore.isUpdateToolbar],
      () => {
        if (isLayerSelected.value) {
          selectedRect.value = {};
          return;
        }
        nextTick(() => {
          const target = document.querySelector(`[data-id=${editorStore.selectedElement?.id}]`);
          const rect = getBoundingClientRect(target) as ElementRect;
          selectedRect.value = rect;
          startTracking();
        });
      },
    );

    /**
     * 浮动条要用**视口**坐标（共享外壳是 position: fixed）。
     *
     * 上面的 `getBoundingClientRect` 是**画布相对**坐标（沿 offsetParent 累加到 #editor），
     * 只适合定位 `.toolbar-box` 那个绝对定位的选中框；直接喂给 fixed 浮动条会整体偏移画布原点。
     * 这里改用原生 getBoundingClientRect：它自带画布缩放（transform）的换算。
     */
    const anchorRect = ref<AnchorRect | null>(null);
    /** 中间画布区：浮动条与面板都必须留在里面，不能盖到左右面板 */
    const stageBounds = ref<AnchorBounds | null>(null);

    /**
     * 画布的平移与缩放都是**容器 transform**（`viewport.panX/panY/zoom`），
     * 不会触发 scroll 事件 —— 只靠 scroll/resize 监听会让浮动条停在旧坐标，
     * 表现为「画布移动后 tool 没跟上」。这里逐帧比对元素视口矩形，
     * 平移 / 缩放 / 滚动 / 布局变化全都能覆盖。
     */
    let anchorFrame = 0;

    const readAnchorRect = (): AnchorRect | null => {
      const id = editorStore.selectedElement?.id;
      if (!id || isLayerSelected.value) return null;
      const target = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (!target) return null;
      const rect = target.getBoundingClientRect();
      return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
    };

    const sameRect = (a: AnchorRect | null, b: AnchorRect | null) =>
      a === b ||
      (a != null &&
        b != null &&
        Math.abs(a.top - b.top) < 0.5 &&
        Math.abs(a.left - b.left) < 0.5 &&
        Math.abs(a.width - b.width) < 0.5 &&
        Math.abs(a.height - b.height) < 0.5);

    const readStageBounds = (): AnchorBounds | null => {
      const stage = document.querySelector('[data-canvas-stage]') as HTMLElement | null;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom };
    };

    const trackAnchor = () => {
      const next = readAnchorRect();
      // 只在真的变了才写：每帧都写会触发无意义的重新渲染
      if (!sameRect(next, anchorRect.value)) anchorRect.value = next;
      const bounds = readStageBounds();
      const prev = stageBounds.value;
      if (
        !prev !== !bounds ||
        (bounds &&
          prev &&
          (prev.top !== bounds.top ||
            prev.left !== bounds.left ||
            prev.right !== bounds.right ||
            prev.bottom !== bounds.bottom))
      ) {
        stageBounds.value = bounds;
      }
      if (next) anchorFrame = requestAnimationFrame(trackAnchor);
      else anchorFrame = 0;
    };

    const startTracking = () => {
      if (anchorFrame) return;
      anchorFrame = requestAnimationFrame(trackAnchor);
    };

    onMounted(startTracking);
    onBeforeUnmount(() => {
      if (anchorFrame) cancelAnimationFrame(anchorFrame);
      anchorFrame = 0;
    });

    return () =>
      // 预览模式只展示页面本身：选中框、悬停框与浮动操作条都不渲染
      editorStore.isPreview ? null : (
        <>
          {/* 定位必须走内联 style：emotion class 与 index.scss 的 .toolbar-box 同权重，
              Vite 注入样式表的先后顺序会让 top/left 被后者覆盖，导致框错位到画布左上角 */}
          <div class={`toolbar-box ${showSelectedBox.value ? ' selected' : ''}`} style={selectedStyle.value}>
            <CanvasToolBar
              rect={showSelectedBox.value ? anchorRect.value : null}
              bounds={stageBounds.value}
              // 名称缺失时回落到类型名：Agent 生成的页面可能没有语义名，
              // 空着会让浮动条只剩一排图标，看不出选中的是什么
              name={
                editorStore.selectElementMap?.name ||
                editorStore.selectElementMap?.type ||
                editorStore.selectedElement?.type ||
                ''
              }
              onRename={isLayerSelected.value ? undefined : () => undefined}
              onCommitRename={(next: string) => {
                const elementId = editorStore.selectedElement?.id;
                if (!elementId) return;
                editorStore.renameElement(elementId, next);
              }}
            >
              {{
                default: () => (
                  <div class="canvas-tool-actions">
                    {/* 选中元素后可直接让 AI 改它：打开弹框时会带着这个选中项作为上下文 */}
                    <IconButton
                      size={22}
                      tip="AI 助手"
                      placement="top"
                      onClick={(event: MouseEvent) => {
                        event.stopPropagation();
                        editorStore.setAiAssistantOpen(true);
                      }}
                    >
                      <span class="tool-ai-icon">
                        <Sparkles size={14} />
                      </span>
                    </IconButton>
                    {chartProps.value ? (
                      <IconButton
                        size={22}
                        tip="图表数据排序"
                        placement="top"
                        onClick={(event: MouseEvent) => {
                          event.stopPropagation();
                          toggleOrderPanel('chart');
                        }}
                      >
                        <ListTree size={14} />
                      </IconButton>
                    ) : null}
                    {/* 注册表驱动：任何组件只要有「内部有序列表」就出图标 */}
                    {orderableDefs.value.map((def) => (
                      <IconButton
                        key={def.key}
                        size={22}
                        tip={def.label}
                        placement="top"
                        onClick={(event: MouseEvent) => {
                          event.stopPropagation();
                          toggleOrderPanel(def.key);
                        }}
                      >
                        <ListTree size={14} />
                      </IconButton>
                    ))}
                    <IconButton
                      size={22}
                      tip="上移"
                      placement="top"
                      onClick={(event: MouseEvent) => {
                        event.stopPropagation();
                        editorStore.moveElement(-1);
                      }}
                    >
                      <ArrowUp size={14} />
                    </IconButton>
                    <IconButton
                      size={22}
                      tip="下移"
                      placement="top"
                      onClick={(event: MouseEvent) => {
                        event.stopPropagation();
                        editorStore.moveElement(1);
                      }}
                    >
                      <ArrowDown size={14} />
                    </IconButton>
                    <IconButton
                      size={22}
                      tip="复制"
                      placement="top"
                      onClick={(event: MouseEvent) => {
                        event.stopPropagation();
                        editorStore.copyElement();
                      }}
                    >
                      <Copy size={14} />
                    </IconButton>
                    <IconButton
                      size={22}
                      tip="删除"
                      placement="top"
                      onClick={async (event: MouseEvent) => {
                        event.stopPropagation();
                        // 删除前先记下目标：确认弹窗期间的选中变化不应影响这次删除
                        const elementId = editorStore.selectedElement?.id;
                        if (!elementId) return;
                        const elementName = editorStore.selectElementMap?.name || '该组件';
                        const ok = await confirmDelete(`确定删除「${elementName}」吗？删除后可 Ctrl+Z 撤销。`);
                        if (!ok) return;
                        editorStore.removeElement(elementId);
                        editorStore.setSelectedElement(null);
                      }}
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                ),
                panel: (anchor: { align: 'left' | 'right'; flipDown: boolean }) => (
                  <>
                    {activeOrderKey.value === 'chart' && chartProps.value ? (
                      <CanvasOrderPanel
                        title="图表数据排序"
                        anchor={anchor}
                        sections={chartOrderSections(shownGrids.value, { hidden: hiddenGridIndexes.value })}
                        rowWrapper={SortableRow}
                        dragTypePrefix="EDITOR_CHART_SERIES"
                        // 排序/显隐写在结构脚本之后应用，脚本启用时同样可拖
                        scriptLocked={false}
                        emptyText="这个图表还没有数据系列"
                        onReorder={(sectionIndex: number, from: number, to: number) =>
                          reorderSeries(sectionIndex, from, to)
                        }
                        onReorderSection={(from: number, to: number) => reorderGrids(from, to)}
                        onToggleVisible={(sectionIndex: number, index: number) =>
                          toggleSeriesVisible(sectionIndex, index)
                        }
                        onDragStart={() => editorStore.captureChartSeriesDrag()}
                        onClose={closeOrderPanel}
                      />
                    ) : null}
                    {activeListDef.value ? (
                      <CanvasOrderPanel
                        title={activeListDef.value.label}
                        anchor={anchor}
                        flat
                        rows={activeListRows.value}
                        rowWrapper={SortableRow}
                        dragTypePrefix={`EDITOR_LIST_${activeListDef.value.key}`}
                        showFixed={Boolean(activeListDef.value.fixed)}
                        showField={Boolean(activeListDef.value.field)}
                        showVisible={Boolean(activeListDef.value.toggleHidden)}
                        scriptLocked={false}
                        emptyText="这个组件还没有可排序的项"
                        onReorder={(_sectionIndex: number, from: number, to: number) =>
                          reorderFlat(activeListDef.value!, from, to)
                        }
                        onToggleVisible={(_sectionIndex: number, index: number) =>
                          toggleFlatVisible(activeListDef.value!, index)
                        }
                        onToggleFixed={
                          activeListDef.value.fixed
                            ? (index: number, fixed: 'left' | 'right') => toggleColumnFixed(index, fixed)
                            : undefined
                        }
                        onDragStart={() => editorStore.captureTableColumnsDrag()}
                        onClose={closeOrderPanel}
                      />
                    ) : null}
                  </>
                ),
              }}
            </CanvasToolBar>
          </div>
          <div class={`toolbar-box ${props.hoverTarget ? ' hover' : ''}`} style={hoverStyle.value}></div>
        </>
      );
  },
});
