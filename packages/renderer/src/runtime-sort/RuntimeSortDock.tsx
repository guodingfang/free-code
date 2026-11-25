import { computed, defineComponent, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import { cx } from '@emotion/css';
import { CheckCircle2, EyeOff, MousePointer2, Paintbrush, RotateCcw, Undo2, X } from '@free-code/icons';
import type { RuntimeSortSaveStatus } from './useRuntimeSort';
import RuntimeSortTool from './RuntimeSortTool';
import {
  CanvasOrderPanel,
  chartOrderSections,
  columnOrderRows,
  isStructureScriptLocked,
  moveIndex,
} from '@free-code/ui/src/CanvasTool';
import type { ChartSeriesOverride, TableColumnOverride } from './propOverrides';
import {
  fabClass,
  fabDraggingClass,
  fabIconClass,
  fabLabelClass,
  panelClass,
  headerClass,
  headerIconClass,
  headerMainClass,
  titleClass,
  subtitleClass,
  closeButtonClass,
  bodyClass,
  moduleCardClass,
  moduleHeaderClass,
  moduleTitleClass,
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
  switchClass,
  switchOnClass,
  switchKnobClass,
  switchKnobOnClass,
  inlineActionsClass,
  smallButtonClass,
  activeHintClass,
  hiddenListClass,
  emptyClass,
  footerClass,
  statusDotClass,
  statusWarningDotClass,
  footerHintClass,
  kbdClass,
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
  },
  setup(props) {
    const open = ref(false);
    const adjusting = ref(false);
    /** 当前打开内部排序面板的组件：同一次会话内只可能有一个 */
    const orderTarget = ref<{ id: string; kind: 'chart' | 'table' } | null>(null);

    const openOrder = (id: string, kind: 'chart' | 'table') => {
      orderTarget.value = { id, kind };
    };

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

    /** 结构脚本接管时，访客改顺序也不会生效 */
    const orderScriptLocked = computed(() => {
      const target = orderTarget.value;
      const current = orderProps.value;
      if (!target || !current) return false;
      return target.kind === 'chart'
        ? isStructureScriptLocked(current, 'gridsScript', 'gridsScriptEnabled')
        : isStructureScriptLocked(current, 'columnsScript', 'columnsScriptEnabled');
    });

    /** 当前顺序（原始下标）；表格与图表第 0 节都走这里 */
    const currentOrder = (sectionIndex: number): number[] =>
      orderTarget.value?.kind === 'table'
        ? orderRows().map((row) => row.index)
        : (orderSections()[sectionIndex]?.rows.map((row) => row.index) ?? []);

    const currentHidden = (sectionIndex: number): number[] =>
      orderTarget.value?.kind === 'table'
        ? ((orderTarget.value && props.tableOverrideOf(orderTarget.value.id)?.hidden) ?? [])
        : ((orderTarget.value && props.chartOverrideOf(orderTarget.value.id)?.hidden[sectionIndex]) ?? []);

    /** 拖拽 / 上下按钮最终都落成「新的原始下标顺序」 */
    const reorderOrdered = (sectionIndex: number, from: number, to: number) => {
      const target = orderTarget.value;
      if (!target) return;
      const next = moveIndex(currentOrder(sectionIndex), from, to);
      if (target.kind === 'table') props.onTableOrder(target.id, next);
      else props.onChartOrder(target.id, sectionIndex, next);
    };

    /** 列固定：同侧再点一次取消（写 ''），与编辑器的交互一致 */
    const toggleColumnFixed = (index: number, side: 'left' | 'right') => {
      const target = orderTarget.value;
      if (!target || target.kind !== 'table') return;
      const current = orderRows().find((row) => row.index === index)?.fixed ?? '';
      props.onTableFixed(target.id, index, current === side ? '' : side);
    };

    const toggleOrdered = (sectionIndex: number, index: number) => {
      const target = orderTarget.value;
      if (!target) return;
      const current = currentHidden(sectionIndex);
      const next = current.includes(index) ? current.filter((item) => item !== index) : [...current, index];
      if (target.kind === 'table') props.onTableHidden(target.id, next);
      else props.onChartHidden(target.id, sectionIndex, next);
    };

    /** 图表：按节摊开（访客覆盖参与排序与显隐） */
    const orderSections = () => {
      const target = orderTarget.value;
      const current = orderProps.value;
      if (!target || !current) return [];
      if (target.kind === 'table') return [];
      const override = props.chartOverrideOf(target.id);
      return chartOrderSections(current.grids, {
        order: override?.gridOrder,
        hidden: override?.hidden,
      });
    };

    /** 表格：扁平列 */
    const orderRows = () => {
      const target = orderTarget.value;
      const current = orderProps.value;
      if (!target || !current || target.kind !== 'table') return [];
      const override = props.tableOverrideOf(target.id);
      return columnOrderRows(current.columns, { order: override?.order, hidden: override?.hidden });
    };

    const statusText = computed(() => {
      if (props.status === 'memory') return '存储不可用，调整仅本次有效';
      if (props.status === 'saved') return '已保存到本机';
      return props.hasOverride ? '已恢复为页面原始布局' : '当前为页面原始布局';
    });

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
      // 没拖动才算点击
      if (!moved) openPanel();
    };

    const onFabClick = () => {
      // 位置更新与点击都走 pointerup，click 只用于键盘触发的场景
      if (!moved && !open.value) openPanel();
      moved = false;
    };

    const openPanel = () => {
      open.value = true;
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
    const toggleAdjusting = () => {
      adjusting.value = !adjusting.value;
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
      if (open.value) closePanel();
    };

    onMounted(() => window.addEventListener('keydown', onKeydown));
    onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

    return () => (
      <div data-runtime-sort-ui="">
        {adjusting.value ? (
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
            onSelectedChange={handleSelectedChange}
          >
            {{
              // 面板挂在浮动条内部：位置由条的摆放决定，不再固定在视口角落
              orderPanel: (anchor: { align: 'left' | 'right'; flipDown: boolean }) =>
                orderTarget.value && orderProps.value ? (
                  <CanvasOrderPanel
                    title={orderTarget.value.kind === 'chart' ? '图表数据排序' : '表格列排序'}
                    anchor={anchor}
                    flat={orderTarget.value.kind === 'table'}
                    sections={orderSections()}
                    rows={orderRows()}
                    // 列固定同样可改，但只落访客本机，不回写页面数据
                    showFixed={orderTarget.value.kind === 'table'}
                    scriptLocked={orderScriptLocked.value}
                    canDisableScript={false}
                    emptyText={orderTarget.value.kind === 'chart' ? '这个图表还没有数据系列' : '这个表格还没有列'}
                    onReorder={(sectionIndex: number, from: number, to: number) =>
                      reorderOrdered(sectionIndex, from, to)
                    }
                    onToggleVisible={(sectionIndex: number, index: number) => toggleOrdered(sectionIndex, index)}
                    onToggleFixed={(index: number, side: 'left' | 'right') => toggleColumnFixed(index, side)}
                    onClose={() => (orderTarget.value = null)}
                  />
                ) : null,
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
              <button type="button" class={closeButtonClass} aria-label="关闭" title="关闭" onClick={closePanel}>
                <X size={16} />
              </button>
            </header>

            <div class={bodyClass}>
              {/* 模块一：布局调整（后续每个可定制能力按同样结构再加一块） */}
              <section class={moduleCardClass}>
                <div class={moduleHeaderClass}>
                  <span class={cx(featureIconClass, adjusting.value ? featureIconActiveClass : '')}>
                    <MousePointer2 size={15} />
                  </span>
                  <div class={featureMainClass}>
                    <div class={featureTitleClass}>布局调整</div>
                  </div>
                  <button
                    type="button"
                    class={cx(switchClass, adjusting.value ? switchOnClass : '')}
                    role="switch"
                    aria-checked={adjusting.value}
                    aria-label="布局调整"
                    title={adjusting.value ? '关闭布局调整' : '开启布局调整'}
                    onClick={toggleAdjusting}
                  >
                    <span class={cx(switchKnobClass, adjusting.value ? switchKnobOnClass : '')} />
                  </button>
                </div>
                <p class={moduleHintClass}>开启后在页面上点选组件，调整顺序、显隐或组件内部的数据排序。</p>
                {adjusting.value ? (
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
                    <span class={activeHintClass}>
                      <CheckCircle2 size={12} />
                      调整中
                    </span>
                  </div>
                ) : null}
              </section>

              {/* 模块二：已隐藏组件 */}
              <section class={moduleCardClass}>
                <div class={moduleHeaderClass}>
                  <span class={featureIconClass}>
                    <EyeOff size={15} />
                  </span>
                  <div class={featureMainClass}>
                    <div class={featureTitleClass}>
                      已隐藏组件
                      <span class={countChipClass}>{props.hiddenItems.length}</span>
                    </div>
                  </div>
                  {props.hiddenItems.length > 1 ? (
                    <button type="button" class={smallButtonClass} title="全部恢复显示" onClick={props.onShowAll}>
                      全部恢复
                    </button>
                  ) : null}
                </div>

                {props.hiddenItems.length ? (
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
                    还没有隐藏的组件。开启布局调整后选中组件，用浮动条里的隐藏即可。
                  </p>
                )}
              </section>
            </div>

            <footer class={footerClass}>
              <span class={cx(statusDotClass, props.status === 'memory' ? statusWarningDotClass : '')} />
              {statusText.value}
              <span class={footerHintClass}>
                <span class={kbdClass}>Esc</span> 结束
              </span>
            </footer>
          </aside>
        ) : (
          <button
            ref={fabRef}
            type="button"
            class={fabDragging.value ? cx(fabClass, fabDraggingClass) : fabClass}
            style={fabStyle.value}
            title="页面定制（可拖动）"
            aria-label="页面定制"
            onPointerdown={onFabPointerDown}
            onPointermove={onFabPointerMove}
            onPointerup={onFabPointerUp}
            onClick={onFabClick}
          >
            <span class={fabIconClass}>
              <Paintbrush size={13} />
            </span>
            <span class={fabLabelClass}>页面定制</span>
          </button>
        )}
      </div>
    );
  },
});
