import { computed, defineComponent, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import { cx } from '@emotion/css';
import {
  CheckCircle2,
  Check,
  ChevronDown,
  Database,
  EyeOff,
  Minus,
  MousePointer2,
  Paintbrush,
  RotateCcw,
  Undo2,
  X,
} from '@free-code/icons';
import type { RuntimeSortSaveStatus } from './useRuntimeSort';
import type { RuntimeMockSaveStatus } from '../runtime-mock/useRuntimeMock';
import type { RuntimeMockApiOption } from '../runtime-mock/mockData';
import RuntimeSortTool from './RuntimeSortTool';
import {
  CanvasOrderPanel,
  chartOrderSections,
  columnOrderRows,
  findOrderableList,
  listRows,
} from '@free-code/ui/src/CanvasTool';
import { moveByOriginalIndex, type ChartSeriesOverride, type TableColumnOverride } from './propOverrides';
import {
  adjustingBarClass,
  adjustingBarTextClass,
  collapseChevronClass,
  collapseRowClass,
  fabClass,
  fabDraggingClass,
  fabIconClass,
  fabAdjustingClass,
  fabIconAdjustingClass,
  fabLabelClass,
  finishButtonClass,
  panelClass,
  primaryButtonClass,
  headerClass,
  headerIconClass,
  headerMainClass,
  titleClass,
  subtitleClass,
  closeButtonClass,
  bodyClass,
  moduleCardClass,
  moduleHintClass,
  sectionTitleClass,
  countChipClass,
  hiddenRowClass,
  hiddenNameClass,
  hiddenTypeClass,
  restoreButtonClass,
  featureRowClass,
  featureRowActiveClass,
  featureIconClass,
  featureIconActiveClass,
  featureMainClass,
  featureTitleClass,
  featureDescClass,
  inlineActionsClass,
  smallButtonClass,
  hiddenListClass,
  emptyClass,
  footerClass,
  statusDotClass,
  statusWarningDotClass,
  footerHintClass,
  kbdClass,
  switchClass,
  switchKnobClass,
  switchKnobOnClass,
  switchOnClass,
  mockToolbarClass,
  mockCheckboxLabelClass,
  mockCheckboxBoxClass,
  mockCheckboxBoxCheckedClass,
  mockCheckboxBoxPartialClass,
  mockCountClass,
  safeBottom,
  safeRight,
} from './dockStyles';
import {
  FAB_HEIGHT,
  FAB_STORAGE_KEY,
  FAB_WIDTH,
  clampFabPoint,
  exceedsDragThreshold,
  readFabPoint,
  resolvePanelPosition,
  type FabPoint,
} from './fabPosition';

/**
 * 访客的「页面定制」入口：悬浮按钮打开面板，面板内是各项可定制能力。
 *
 * 「调整布局」只是其中一项（由开关控制）：开启后由 `RuntimeSortTool` 在画布上
 * 提供与编辑器一致的浮动条（上移 / 下移 / 隐藏 / 组件内部排序）。
 * 本面板同时负责撤销、恢复原始布局与已隐藏项的恢复。
 */
export default defineComponent({
  name: 'RuntimeSortDock',
  props: {
    status: { type: String as PropType<RuntimeSortSaveStatus>, required: true },
    canUndo: { type: Boolean, default: false },
    hasOverride: { type: Boolean, default: false },
    hiddenItems: {
      type: Array as PropType<Array<{ id: string; name: string; typeLabel: string }>>,
      default: () => [],
    },
    selectableIds: { type: Object as PropType<ReadonlySet<string>>, required: true },
    nameOf: { type: Function as PropType<(id: string) => string>, required: true },
    canMoveUp: { type: Function as PropType<(id: string) => boolean>, required: true },
    canMoveDown: { type: Function as PropType<(id: string) => boolean>, required: true },
    onMoveUp: { type: Function as PropType<(id: string) => void>, required: true },
    onMoveDown: { type: Function as PropType<(id: string) => void>, required: true },
    onHide: { type: Function as PropType<(id: string) => void>, required: true },
    typeOf: { type: Function as PropType<(id: string) => string>, required: true },
    propsOf: { type: Function as PropType<(id: string) => Record<string, any> | null>, required: true },
    chartOverrideOf: {
      type: Function as PropType<(id: string) => ChartSeriesOverride | undefined>,
      required: true,
    },
    tableOverrideOf: {
      type: Function as PropType<(id: string) => TableColumnOverride | undefined>,
      required: true,
    },
    onChartGroupOrder: {
      type: Function as PropType<(id: string, order: number[]) => void>,
      required: true,
    },
    /** 通用内部有序列表的访客覆盖（下标格式） */
    propListOverrideOf: {
      type: Function as PropType<(id: string, listKey: string) => { order: number[]; hidden: number[] } | undefined>,
      required: true,
    },
    onPropListOrder: {
      type: Function as PropType<(id: string, listKey: string, order: number[]) => void>,
      required: true,
    },
    onPropListHidden: {
      type: Function as PropType<(id: string, listKey: string, hidden: number[]) => void>,
      required: true,
    },
    onChartOrder: {
      type: Function as PropType<(id: string, gridIndex: number, order: number[]) => void>,
      required: true,
    },
    onChartHidden: {
      type: Function as PropType<(id: string, gridIndex: number, hidden: number[]) => void>,
      required: true,
    },
    onTableOrder: { type: Function as PropType<(id: string, order: number[]) => void>, required: true },
    onTableHidden: { type: Function as PropType<(id: string, hidden: number[]) => void>, required: true },
    onTableFixed: {
      type: Function as PropType<(id: string, index: number, side: 'left' | 'right' | '') => void>,
      required: true,
    },
    onShow: { type: Function as PropType<(id: string) => void>, required: true },
    onShowAll: { type: Function as PropType<() => void>, required: true },
    undo: { type: Function as PropType<() => void>, required: true },
    reset: { type: Function as PropType<() => void>, required: true },
    /** 是否允许访客调整布局（runtimeSort.enabled）；关闭时面板只保留接口 Mock */
    layoutEnabled: { type: Boolean, default: true },
    /** 是否允许访客使用接口 Mock */
    mockEnabled: { type: Boolean, default: false },
    mockApis: { type: Array as PropType<RuntimeMockApiOption[]>, default: () => [] },
    mockStatus: { type: String as PropType<RuntimeMockSaveStatus>, default: 'idle' },
    onToggleMockApi: { type: Function as PropType<(apiId: string) => void>, default: undefined },
    allMocked: { type: Boolean, default: false },
    onToggleAllMock: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props) {
    const open = ref(false);
    const adjusting = ref(false);
    /** 「已隐藏组件」默认收起：多数时候是 0 条，展开只为恢复 */
    const hiddenExpanded = ref(false);
    const mockExpanded = ref(false);
    /** 当前打开内部排序面板的组件：同一次会话内只可能有一个 */
    /**
     * 当前打开内部排序面板的组件 + 列表 key。
     *
     * key 来自 `@free-code/ui` 的注册表（'chart' 是图表多节的特例，其余是 ORDERABLE_LISTS 的 key），
     * 这样新增组件不用改这里。
     */
    const orderTarget = ref<{ id: string; kind: string } | null>(null);

    const openOrder = (id: string, kind: string) => {
      orderTarget.value = { id, kind };
    };

    /** 当前打开的是注册表里的哪个列表（'chart' 之外） */
    const activeListDef = computed(() =>
      orderTarget.value && orderTarget.value.kind !== 'chart'
        ? findOrderableList(props.typeOf(orderTarget.value.id), orderTarget.value.kind)
        : undefined,
    );

    /**
     * 换选中项就收起内部排序面板。
     * 面板挂在 Dock 上、选中项记在 Tool 里，两者必须显式同步，
     * 否则点了别的组件、上一个图表的排序面板会一直留在屏幕上。
     */
    const handleSelectedChange = (id: string) => {
      if (orderTarget.value && orderTarget.value.id !== id) orderTarget.value = null;
    };

    const orderProps = computed(() => {
      const target = orderTarget.value;
      return target ? props.propsOf(target.id) : null;
    });

    /** 当前顺序（原始下标）；表格与图表第 0 节都走这里 */
    const isFlat = () => orderTarget.value?.kind !== 'chart';

    const currentOrder = (sectionIndex: number): number[] =>
      isFlat()
        ? (activeListDef.value ? orderListRows() : orderRows()).map((row) => row.index)
        : (orderSections()
            .find((section) => section.gridIndex === sectionIndex)
            ?.rows.map((row) => row.index) ?? []);

    const currentHidden = (sectionIndex: number): number[] => {
      const target = orderTarget.value;
      if (!target) return [];
      if (activeListDef.value) {
        return props.propListOverrideOf(target.id, activeListDef.value.key)?.hidden ?? [];
      }
      if (target.kind === 'table') return props.tableOverrideOf(target.id)?.hidden ?? [];
      return props.chartOverrideOf(target.id)?.hidden[sectionIndex] ?? [];
    };

    /** 分组换序：面板给的是**节位置**，换成「原始下标」再落盘 */
    const reorderGroups = (from: number, to: number) => {
      const target = orderTarget.value;
      if (!target) return;
      const sectionsNow = orderSections();
      const current = sectionsNow.map((section) => section.gridIndex);
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) return;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      props.onChartGroupOrder(target.id, next);
    };

    /** 拖拽 / 上下按钮最终都落成「新的原始下标顺序」 */
    const reorderOrdered = (sectionIndex: number, from: number, to: number) => {
      const target = orderTarget.value;
      if (!target) return;
      const current = currentOrder(sectionIndex);
      const next = moveByOriginalIndex(current, from, to);
      if (next === current) return;
      if (activeListDef.value) props.onPropListOrder(target.id, activeListDef.value.key, next);
      else if (target.kind === 'table') props.onTableOrder(target.id, next);
      else props.onChartOrder(target.id, sectionIndex, next);
    };

    /** 列固定：同侧再点一次取消（写 ''），与编辑器的交互一致 */
    const toggleColumnFixed = (index: number, side: 'left' | 'right') => {
      const target = orderTarget.value;
      if (!target || target.kind !== 'table') return;
      // 必须读面板上那份（含访客覆盖），读另一条路径会拿到列自带值，取消不掉
      const rows = activeListDef.value ? orderListRows() : orderRows();
      const current = rows.find((row) => row.index === index)?.fixed ?? '';
      props.onTableFixed(target.id, index, current === side ? '' : side);
    };

    const toggleOrdered = (sectionIndex: number, index: number) => {
      const target = orderTarget.value;
      if (!target) return;
      const current = currentHidden(sectionIndex);
      const next = current.includes(index) ? current.filter((item) => item !== index) : [...current, index];
      if (activeListDef.value) props.onPropListHidden(target.id, activeListDef.value.key, next);
      else if (target.kind === 'table') props.onTableHidden(target.id, next);
      else props.onChartHidden(target.id, sectionIndex, next);
    };

    /** 图表：按节摊开（访客覆盖参与排序与显隐） */
    const orderSections = () => {
      const target = orderTarget.value;
      const current = orderProps.value;
      if (!target || !current) return [];
      if (target.kind !== 'chart') return [];
      const override = props.chartOverrideOf(target.id);
      return chartOrderSections(current.grids, {
        order: override?.gridOrder,
        hidden: override?.hidden,
        sectionOrder: override?.chartGroupOrder,
      });
    };

    /** 通用内部列表（数据项 / 描述条目 / 步骤…）：直接按访客覆盖摊成行 */
    const orderListRows = () => {
      const target = orderTarget.value;
      const def = activeListDef.value;
      const current = orderProps.value;
      if (!target || !def || !current) return [];
      const override = props.propListOverrideOf(target.id, def.key);
      // TablePro 也走注册表这条路，固定同样要叠访客覆盖，否则图标状态不动
      const fixedOverride = def.key === 'table' ? props.tableOverrideOf(target.id)?.fixed : undefined;
      return listRows(def, current, {
        order: override?.order,
        hidden: override?.hidden,
        ...(fixedOverride ? { fixed: fixedOverride } : {}),
      });
    };

    /** 表格：扁平列 */
    const orderRows = () => {
      const target = orderTarget.value;
      const current = orderProps.value;
      if (!target || !current || target.kind !== 'table') return [];
      const override = props.tableOverrideOf(target.id);
      // 固定也走覆盖：访客的固定只落本机，列自带的 fixed 是编辑时写的，两者要叠在一起看
      return columnOrderRows(current.columns, {
        order: override?.order,
        hidden: override?.hidden,
        fixed: override?.fixed,
      });
    };

    const statusText = computed(() => {
      if (props.status === 'memory') return '存储不可用，调整仅本次有效';
      if (props.status === 'saved') return '已保存到本机';
      return props.hasOverride ? '已恢复为页面原始布局' : '当前为页面原始布局';
    });
    const mockStatusText = computed(() => {
      if (props.mockStatus === 'memory') return '存储不可用，接口 Mock 仅本次有效';
      if (props.mockStatus === 'saved') return '接口 Mock 已保存到本机';
      return '当前未启用接口 Mock';
    });
    const footerStatusText = computed(() => (props.layoutEnabled ? statusText.value : mockStatusText.value));
    const footerStatusMemory = computed(() =>
      props.layoutEnabled ? props.status === 'memory' : props.mockStatus === 'memory',
    );
    const mockedCount = computed(() => props.mockApis.filter((api) => api.mocked).length);
    const partiallyMocked = computed(() => mockedCount.value > 0 && !props.allMocked);

    /* ── 悬浮球位置：可拖动，位置存本地 ── */
    const fabPoint = ref<FabPoint | null>(null);
    const fabDragging = ref(false);
    const fabRef = ref<HTMLElement | null>(null);
    const panelRef = ref<HTMLElement | null>(null);
    /** 面板实际尺寸：决定开在球的哪一侧，避免被视口裁掉 */
    const panelSize = ref({ width: 380, height: 420 });

    const readStoredFab = (): FabPoint | null => {
      try {
        return readFabPoint(window.localStorage?.getItem(FAB_STORAGE_KEY) ?? null);
      } catch {
        // 隐私模式 / 禁用站点数据：只影响记忆位置，功能照常
        return null;
      }
    };

    const stored = readStoredFab();
    if (stored) fabPoint.value = clampFabPoint(stored, { width: window.innerWidth, height: window.innerHeight });

    const fabStyle = computed(() => {
      const point = fabPoint.value;
      if (!point) return { right: safeRight, bottom: safeBottom };
      return { left: `${point.x}px`, top: `${point.y}px`, right: 'auto', bottom: 'auto' };
    });

    const panelStyle = computed(() => {
      const point = fabPoint.value;
      if (!point) return { right: safeRight, bottom: safeBottom };
      const position = resolvePanelPosition(point, panelSize.value, {
        width: window.innerWidth,
        height: window.innerHeight,
      });
      return { left: `${position.left}px`, top: `${position.top}px`, right: 'auto', bottom: 'auto' };
    });

    /** 拖动：pointerdown 记录起点，超过阈值才算拖动，松手才落库并夹进视口 */
    let dragStart: { pointerX: number; pointerY: number; originX: number; originY: number } | null = null;
    let moved = false;

    const onFabPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      dragStart = {
        pointerX: event.clientX,
        pointerY: event.clientY,
        originX: rect.left,
        originY: rect.top,
      };
      moved = false;
      (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    };

    const onFabPointerMove = (event: PointerEvent) => {
      if (!dragStart) return;
      const dx = event.clientX - dragStart.pointerX;
      const dy = event.clientY - dragStart.pointerY;
      if (!moved && !exceedsDragThreshold(dx, dy)) return;
      moved = true;
      fabDragging.value = true;
      fabPoint.value = clampFabPoint(
        { x: dragStart.originX + dx, y: dragStart.originY + dy },
        { width: window.innerWidth, height: window.innerHeight },
        { width: FAB_WIDTH, height: FAB_HEIGHT },
      );
    };

    const onFabPointerUp = (event: PointerEvent) => {
      if (!dragStart) return;
      (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
      dragStart = null;
      if (fabDragging.value) {
        fabDragging.value = false;
        try {
          window.localStorage?.setItem(FAB_STORAGE_KEY, JSON.stringify(fabPoint.value));
        } catch {
          // 存不了就算了：本次会话内位置仍然有效
        }
        return;
      }
      // 没拖动才算点击：入口逻辑统一在 onFabClick（一次进入调整）
      // 这里不再 openPanel()，否则 pointerup 先打开面板、click 又被当成「已打开」而什么都不做
    };

    /**
     * 点悬浮入口**一次**就进入调整模式：打开面板 + 立刻可点选组件。
     *
     * 原来要先开面板、再拨「布局调整」开关，两步才用得上；这个开关没有第二种用途，去掉。
     */
    /**
     * 点悬浮入口**一次**就进入调整模式（面板 + 可点选组件）。
     *
     * 拖动过的不算点击；面板已打开时不再重复开。
     */
    const onFabClick = () => {
      if (moved) return;
      if (open.value) return;
      if (!props.layoutEnabled) {
        openPanel();
        return;
      }
      // 已在调整中只是把面板收起来过：点一下收回面板，不必重新开始
      if (adjusting.value) openPanel();
      else startAdjusting();
    };

    const openPanel = () => {
      open.value = true;
    };

    const startAdjusting = () => {
      if (!props.layoutEnabled) {
        openPanel();
        return;
      }
      open.value = true;
      adjusting.value = true;
    };

    watch(open, (value) => {
      if (!value) return;
      // 面板高度随内容变化（已隐藏项条数不定），开之前先按真实尺寸算摆放
      requestAnimationFrame(() => {
        const element = panelRef.value;
        if (!element) return;
        panelSize.value = { width: element.offsetWidth, height: element.offsetHeight };
      });
    });

    /** 「调整布局」是面板里的一项能力，由开关控制，不再和入口绑定 */
    /** 结束调整：收起浮动条，回到只读浏览 */
    const finishAdjusting = () => {
      adjusting.value = false;
      open.value = false;
    };

    /**
     * 收起面板但**保持调整中**。
     *
     * 面板固定在右下角 380px，挡住的组件就点不到了；只留一颗「调整中」小胶囊，
     * 页面才真正可点。
     */
    const minimizePanel = () => {
      open.value = false;
    };

    const closePanel = () => {
      open.value = false;
      adjusting.value = false;
    };

    // 结束调整时连面板一起收起，否则下次进来会挂在别的组件上
    watch(adjusting, (value) => {
      if (!value) orderTarget.value = null;
    });

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // 逐层退出：排序面板 → 定制面板 → 调整模式
      if (orderTarget.value) {
        orderTarget.value = null;
        return;
      }
      if (open.value) {
        if (adjusting.value) minimizePanel();
        else closePanel();
        return;
      }
      if (adjusting.value) finishAdjusting();
    };

    onMounted(() => window.addEventListener('keydown', onKeydown));
    onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
    watch(
      () => props.layoutEnabled,
      (enabled) => {
        if (!enabled) adjusting.value = false;
      },
    );

    return () => (
      <div data-runtime-sort-ui="">
        {adjusting.value && props.layoutEnabled ? (
          <RuntimeSortTool
            selectableIds={props.selectableIds}
            nameOf={props.nameOf}
            canMoveUp={props.canMoveUp}
            canMoveDown={props.canMoveDown}
            onMoveUp={props.onMoveUp}
            onMoveDown={props.onMoveDown}
            onHide={props.onHide}
            typeOf={props.typeOf}
            onOpenOrder={openOrder}
            propsOf={props.propsOf}
            onSelectedChange={handleSelectedChange}
          >
            {{
              // 面板挂在浮动条内部：位置由条的摆放决定，不再固定在视口角落
              orderPanel: (anchor: { align: 'left' | 'right'; flipDown: boolean }) => {
                const target = orderTarget.value;
                if (!target || !orderProps.value) return null;
                const isChart = target.kind === 'chart';
                const def = activeListDef.value;
                return (
                  <CanvasOrderPanel
                    title={isChart ? '图表数据排序' : (def?.label ?? '排序')}
                    anchor={anchor}
                    flat={!isChart}
                    sections={isChart ? orderSections() : []}
                    rows={isChart ? [] : def ? orderListRows() : orderRows()}
                    // 列固定只对表格列有意义，且只落访客本机
                    showFixed={def?.key === 'table'}
                    // 访客看不懂内部字段名（cap / dnap），只给名称与类型
                    showField={false}
                    showVisible={isChart || Boolean(def?.toggleHidden) || def?.key === 'table'}
                    // 覆盖在结构脚本之后应用，脚本启用时同样可排
                    scriptLocked={false}
                    emptyText={isChart ? '这个图表还没有数据系列' : '这里还没有可排序的项'}
                    onReorder={(sectionIndex: number, from: number, to: number) =>
                      reorderOrdered(sectionIndex, from, to)
                    }
                    onReorderSection={isChart ? (from, to) => reorderGroups(from, to) : undefined}
                    onToggleVisible={(sectionIndex: number, index: number) => toggleOrdered(sectionIndex, index)}
                    onToggleFixed={(index: number, side: 'left' | 'right') => toggleColumnFixed(index, side)}
                    onClose={() => (orderTarget.value = null)}
                  />
                );
              },
            }}
          </RuntimeSortTool>
        ) : null}

        {open.value ? (
          <aside
            ref={panelRef}
            class={panelClass}
            style={panelStyle.value}
            role="dialog"
            aria-modal="false"
            aria-label="页面定制"
          >
            <header class={headerClass}>
              <span class={headerIconClass}>
                <Paintbrush size={16} />
              </span>
              <div class={headerMainClass}>
                <h2 class={titleClass}>页面定制</h2>
                <p class={subtitleClass}>只影响你自己的浏览器，不改动页面内容</p>
              </div>
              <button
                type="button"
                class={closeButtonClass}
                aria-label={adjusting.value ? '收起' : '关闭'}
                title={adjusting.value ? '收起（保持调整中）' : '关闭'}
                onClick={adjusting.value ? minimizePanel : closePanel}
              >
                {adjusting.value ? <Minus size={16} /> : <X size={16} />}
              </button>
            </header>

            <div class={bodyClass}>
              {props.layoutEnabled ? (
                <>
                  {/* 状态条：调整中一眼可见，且「完成」就在旁边（原来要靠开关反向关闭） */}
                  {adjusting.value ? (
                    <>
                      <div class={adjustingBarClass}>
                        <MousePointer2 size={14} />
                        <span class={adjustingBarTextClass}>调整中 · 点页面上的组件</span>
                        <button
                          type="button"
                          class={finishButtonClass}
                          title="结束调整（Esc）"
                          onClick={finishAdjusting}
                        >
                          <CheckCircle2 size={12} />
                          完成
                        </button>
                      </div>
                      <div class={inlineActionsClass}>
                        <button
                          type="button"
                          class={smallButtonClass}
                          title="撤销上一步"
                          disabled={!props.canUndo}
                          onClick={props.undo}
                        >
                          <Undo2 size={13} />
                          撤销
                        </button>
                        <button
                          type="button"
                          class={smallButtonClass}
                          title="恢复页面原始布局"
                          disabled={!props.hasOverride}
                          onClick={props.reset}
                        >
                          <RotateCcw size={13} />
                          恢复原始
                        </button>
                      </div>
                    </>
                  ) : (
                    <button type="button" class={primaryButtonClass} onClick={startAdjusting}>
                      <MousePointer2 size={14} />
                      开始调整布局
                    </button>
                  )}

                  {/* 已隐藏组件：默认收起，只在需要恢复时才展开（面板不再被一个空列表占半屏） */}
                  <section class={moduleCardClass}>
                    <button
                      type="button"
                      class={collapseRowClass}
                      aria-expanded={hiddenExpanded.value}
                      onClick={() => (hiddenExpanded.value = !hiddenExpanded.value)}
                    >
                      <span class={featureIconClass}>
                        <EyeOff size={15} />
                      </span>
                      <span class={featureMainClass}>
                        <span class={featureTitleClass}>
                          已隐藏组件
                          <span class={countChipClass}>{props.hiddenItems.length}</span>
                        </span>
                      </span>
                      {props.hiddenItems.length > 1 ? (
                        <span
                          class={restoreButtonClass}
                          role="button"
                          tabindex={0}
                          title="全部恢复显示"
                          onClick={(event: MouseEvent) => {
                            event.stopPropagation();
                            props.onShowAll();
                          }}
                          onKeydown={(event: KeyboardEvent) => {
                            if (event.key !== 'Enter' && event.key !== ' ') return;
                            event.preventDefault();
                            event.stopPropagation();
                            props.onShowAll();
                          }}
                        >
                          全部恢复
                        </span>
                      ) : null}
                      <span
                        class={collapseChevronClass}
                        style={{ transform: hiddenExpanded.value ? 'rotate(180deg)' : 'none' }}
                      >
                        <ChevronDown size={14} />
                      </span>
                    </button>

                    {hiddenExpanded.value ? (
                      props.hiddenItems.length ? (
                        <div class={hiddenListClass}>
                          {props.hiddenItems.map((item) => (
                            <div key={item.id} class={hiddenRowClass}>
                              <span class={hiddenNameClass} title={item.name}>
                                {item.name}
                              </span>
                              <span class={hiddenTypeClass}>{item.typeLabel}</span>
                              <button
                                type="button"
                                class={restoreButtonClass}
                                title="恢复显示"
                                onClick={() => props.onShow(item.id)}
                              >
                                恢复
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p class={emptyClass}>
                          <EyeOff size={13} style={{ marginTop: '2px', flexShrink: 0 }} />
                          还没有隐藏的组件。调整时选中组件，用浮动条里的隐藏即可。
                        </p>
                      )
                    ) : null}
                  </section>
                </>
              ) : null}

              {props.mockEnabled ? (
                <section class={moduleCardClass}>
                  <button
                    type="button"
                    class={collapseRowClass}
                    aria-expanded={mockExpanded.value}
                    onClick={() => (mockExpanded.value = !mockExpanded.value)}
                  >
                    <span class={featureIconClass}>
                      <Database size={15} />
                    </span>
                    <span class={featureMainClass}>
                      <span class={featureTitleClass}>接口 Mock</span>
                    </span>
                    {mockedCount.value > 0 ? <span class={mockCountClass}>已选 {mockedCount.value}</span> : null}
                    <span
                      class={collapseChevronClass}
                      style={{ transform: mockExpanded.value ? 'rotate(180deg)' : 'none' }}
                    >
                      <ChevronDown size={14} />
                    </span>
                  </button>
                  {mockExpanded.value ? (
                    <>
                      <p class={moduleHintClass}>
                        接口没有返回数据时，可打开对应接口的 Mock 用模拟数据查看；会按当前查询条件生成日期范围 /
                        分页条数 / 同名字段。只影响你自己的浏览器，不改页面内容。
                      </p>
                      {props.mockApis.length ? (
                        <>
                          <div class={mockToolbarClass}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-label="全选接口 Mock"
                              aria-checked={props.allMocked ? 'true' : partiallyMocked.value ? 'mixed' : 'false'}
                              class={mockCheckboxLabelClass}
                              onClick={() => props.onToggleAllMock?.()}
                            >
                              <span
                                class={cx(
                                  mockCheckboxBoxClass,
                                  props.allMocked ? mockCheckboxBoxCheckedClass : '',
                                  partiallyMocked.value ? mockCheckboxBoxPartialClass : '',
                                )}
                              >
                                {props.allMocked ? (
                                  <Check size={11} strokeWidth={3} />
                                ) : partiallyMocked.value ? (
                                  <Minus size={11} strokeWidth={3} />
                                ) : null}
                              </span>
                              全选
                            </button>
                            <span class={mockCountClass}>
                              已选 {mockedCount.value} / {props.mockApis.length}
                            </span>
                          </div>
                          <div class={hiddenListClass}>
                            {props.mockApis.map((api) => (
                              <div key={api.id} class={hiddenRowClass}>
                                <span class={hiddenNameClass} title={`${api.method} ${api.url}`}>
                                  {api.name}
                                </span>
                                <span class={hiddenTypeClass}>{api.mocked ? 'Mock 中' : api.method}</span>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={api.mocked}
                                  aria-label={`${api.name} 接口 Mock`}
                                  title={api.mocked ? '关闭接口 Mock，恢复真实请求' : '开启接口 Mock，使用模拟数据'}
                                  class={cx(switchClass, api.mocked ? switchOnClass : '')}
                                  onClick={() => props.onToggleMockApi?.(api.id)}
                                >
                                  <span class={cx(switchKnobClass, api.mocked ? switchKnobOnClass : '')} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <p class={emptyClass}>
                          <Database size={13} style={{ marginTop: '2px', flexShrink: 0 }} />
                          页面没有可 Mock 的接口。
                        </p>
                      )}
                    </>
                  ) : null}
                </section>
              ) : null}
            </div>

            <footer class={footerClass}>
              <span class={cx(statusDotClass, footerStatusMemory.value ? statusWarningDotClass : '')} />
              {footerStatusText.value}
              <span class={footerHintClass}>
                <span class={kbdClass}>Esc</span> 结束
              </span>
            </footer>
          </aside>
        ) : (
          <button
            ref={fabRef}
            type="button"
            class={cx(fabClass, adjusting.value ? fabAdjustingClass : '', fabDragging.value ? fabDraggingClass : '')}
            style={fabStyle.value}
            title={adjusting.value ? '调整中（点开面板）' : '页面定制（可拖动）'}
            aria-label="页面定制"
            onPointerdown={onFabPointerDown}
            onPointermove={onFabPointerMove}
            onPointerup={onFabPointerUp}
            onClick={onFabClick}
          >
            <span class={cx(fabIconClass, adjusting.value ? fabIconAdjustingClass : '')}>
              {adjusting.value ? <MousePointer2 size={13} /> : <Paintbrush size={13} />}
            </span>
            <span class={fabLabelClass}>{adjusting.value ? '调整中 · 继续' : '页面定制'}</span>
          </button>
        )}
      </div>
    );
  },
});
