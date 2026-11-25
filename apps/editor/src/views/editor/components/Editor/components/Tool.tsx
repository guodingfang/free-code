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
import { useEditorStore } from '@free-code/store';
import { IconButton } from '@free-code/ui';
import { ArrowUp, ArrowDown, Columns3, Copy, ListTree, Sparkles, Trash2 } from '@free-code/icons';
import {
  CanvasOrderPanel,
  CanvasToolBar,
  chartOrderSections,
  columnOrderRows,
  type AnchorBounds,
  type AnchorRect,
} from '@free-code/ui/src/CanvasTool';
import { hasSortableSeries, isChartSeriesScriptLocked } from '@/utils/chartSeries';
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

    /**
     * ChartPro 且至少一个图表有 ≥2 个系列时才给排序入口：
     * 单个系列没有顺序可言，多一个常驻图标只是噪声。
     */
    const chartProps = computed<Record<string, any> | null>(() => {
      if (editorStore.selectedElement?.type !== 'ChartPro') return null;
      const props = editorStore.selectElementMap?.config?.props;
      if (!props || !hasSortableSeries(props.grids)) return null;
      return props as Record<string, any>;
    });

    const scriptLocked = computed(() => (chartProps.value ? isChartSeriesScriptLocked(chartProps.value) : false));

    /** TablePro 且列数 ≥2 才给列排序入口（单列没有顺序可言） */
    const tableProps = computed<Record<string, any> | null>(() => {
      if (editorStore.selectedElement?.type !== 'TablePro') return null;
      const props = editorStore.selectElementMap?.config?.props;
      if (!props || tableColumnRows(props.columns).length < 2) return null;
      return props as Record<string, any>;
    });

    const tableScriptLocked = computed(() => {
      const props = tableProps.value;
      if (!props) return false;
      const script = String(props.columnsScript ?? '').trim();
      return Boolean(script) && props.columnsScriptEnabled !== false;
    });

    /** 两个浮层共用一处状态：同一时间只可能有一个生效（选中项唯一） */
    const tablePanelOpen = ref(false);

    const seriesPanelOpen = ref(false);

    const closeSeriesPanel = () => {
      seriesPanelOpen.value = false;
      tablePanelOpen.value = false;
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && (seriesPanelOpen.value || tablePanelOpen.value)) closeSeriesPanel();
    };
    window.addEventListener('keydown', onKeydown);
    onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

    /**
     * 结构脚本接管数据时排序无效，这里就地关掉脚本。
     * 必须确认：关闭后画布改用静态图表配置，可能与脚本当前渲染的结果不同。
     */
    const disableScript = async () => {
      const props = chartProps.value;
      if (!props) return;
      const ok = await ElMessageBox.confirm(
        '关闭后，画布改用「图表数据」里的静态配置，可能与脚本当前渲染的结果不同。\n脚本源码会保留，可随时在右侧面板重新启用。\n是否关闭脚本以启用拖拽排序？',
        '关闭结构脚本',
        { type: 'warning', confirmButtonText: '关闭脚本', cancelButtonText: '取消' },
      );
      if (!ok) return;
      editorStore.captureChartSeriesDrag();
      props.gridsScriptEnabled = false;
      editorStore.editElementProps(props);
    };

    const reorderSeries = (gridIndex: number, from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.reorderChartSeries(elementId, gridIndex, from, to);
    };

    const toggleSeriesVisible = (gridIndex: number, seriesIndex: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.toggleChartSeriesVisible(elementId, gridIndex, seriesIndex);
    };

    const reorderColumns = (from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.reorderTableColumns(elementId, from, to);
    };

    const toggleColumnFixed = (index: number, fixed: 'left' | 'right') => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.setTableColumnFixed(elementId, index, fixed);
    };

    const toggleColumnVisible = (index: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.toggleTableColumnVisible(elementId, index);
    };

    /** 表格列同样受结构脚本接管，给一个就地关闭入口 */
    const disableTableScript = async () => {
      const props = tableProps.value;
      if (!props) return;
      const ok = await ElMessageBox.confirm(
        '关闭后，画布改用「表格列」里的静态配置，可能与脚本当前渲染的结果不同。\n脚本源码会保留，可随时在右侧面板重新启用。\n是否关闭脚本以启用列排序？',
        '关闭结构脚本',
        { type: 'warning', confirmButtonText: '关闭脚本', cancelButtonText: '取消' },
      );
      if (!ok) return;
      editorStore.captureTableColumnsDrag();
      props.columnsScriptEnabled = false;
      editorStore.editElementProps(props);
    };

    const reorderGrids = (from: number, to: number) => {
      const elementId = editorStore.selectedElement?.id;
      if (!elementId) return;
      editorStore.reorderChartGrids(elementId, from, to);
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
                          seriesPanelOpen.value = !seriesPanelOpen.value;
                        }}
                      >
                        <ListTree size={14} />
                      </IconButton>
                    ) : null}
                    {tableProps.value ? (
                      <IconButton
                        size={22}
                        tip="表格列排序"
                        placement="top"
                        onClick={(event: MouseEvent) => {
                          event.stopPropagation();
                          tablePanelOpen.value = !tablePanelOpen.value;
                        }}
                      >
                        <Columns3 size={14} />
                      </IconButton>
                    ) : null}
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
                    {tablePanelOpen.value && tableProps.value ? (
                      <CanvasOrderPanel
                        title="表格列排序"
                        anchor={anchor}
                        flat
                        rows={columnOrderRows(tableProps.value.columns)}
                        showFixed
                        scriptLocked={tableScriptLocked.value}
                        canDisableScript
                        emptyText="这个表格还没有列"
                        onReorder={(sectionIndex: number, from: number, to: number) => reorderColumns(from, to)}
                        onToggleVisible={(_sectionIndex: number, index: number) => toggleColumnVisible(index)}
                        onToggleFixed={(index: number, fixed: 'left' | 'right') => toggleColumnFixed(index, fixed)}
                        onDragStart={() => editorStore.captureTableColumnsDrag()}
                        onDisableScript={() => void disableTableScript()}
                        onClose={closeSeriesPanel}
                      />
                    ) : null}
                    {seriesPanelOpen.value && chartProps.value ? (
                      <CanvasOrderPanel
                        title="图表数据排序"
                        anchor={anchor}
                        sections={chartOrderSections(chartProps.value.grids)}
                        scriptLocked={scriptLocked.value}
                        canDisableScript
                        emptyText="这个图表还没有数据系列"
                        onReorder={(sectionIndex: number, from: number, to: number) =>
                          editorStore.reorderChartSeries(editorStore.selectedElement?.id ?? '', sectionIndex, from, to)
                        }
                        onReorderSection={(from: number, to: number) => reorderGrids(from, to)}
                        onToggleVisible={(sectionIndex: number, index: number) =>
                          editorStore.toggleChartSeriesVisible(
                            editorStore.selectedElement?.id ?? '',
                            sectionIndex,
                            index,
                          )
                        }
                        onDragStart={() => editorStore.captureChartSeriesDrag()}
                        onDisableScript={() => void disableScript()}
                        onClose={closeSeriesPanel}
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
