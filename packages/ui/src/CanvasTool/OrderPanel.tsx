import { computed, defineComponent, onBeforeUnmount, ref, type PropType } from 'vue';
import { ArrowDown, ArrowLeftToLine, ArrowRightToLine, ArrowUp, GripVertical, X } from '@free-code/icons';
import type { OrderRow, OrderSection } from './sortRows';
import {
  dotClass,
  dotOffClass,
  gripClass,
  panelBodyClass,
  panelClass,
  panelEmptyClass,
  panelFooterClass,
  panelHeaderClass,
  panelWarningClass,
  rowChipClass,
  rowClass,
  rowDraggingClass,
  rowHiddenClass,
  rowIconButtonActiveClass,
  rowIconButtonClass,
  rowNameClass,
  sectionBlockClass,
  sectionCountClass,
  sectionTitleClass,
} from './styles';

export type OrderPanelAnchor = { align: 'left' | 'right'; flipDown: boolean };

/**
 * 画布排序面板（图表系列 / 表格列共用）。
 *
 * 定位是**浮动条的子节点**：条在元素上方时向下展开，条翻到下方时向上展开；
 * 条左对齐时面板也左对齐。与编辑器的摆放规则一致。
 */
export default defineComponent({
  name: 'CanvasOrderPanel',
  props: {
    title: { type: String, required: true },
    /** 图表有多节；表格只有一节时传 sections 也行，或用 rows + flat */
    sections: { type: Array as PropType<OrderSection[]>, default: () => [] },
    /** 扁平模式（表格列）：为 true 时渲染 rows 单层列表 */
    flat: { type: Boolean, default: false },
    rows: { type: Array as PropType<OrderRow[]>, default: () => [] },
    anchor: {
      type: Object as PropType<OrderPanelAnchor>,
      default: () => ({ align: 'right', flipDown: false }),
    },
    /** 结构脚本接管数据：排序不生效，需要提示并禁用 */
    scriptLocked: { type: Boolean, default: false },
    /** 是否显示「关闭脚本」按钮 */
    canDisableScript: { type: Boolean, default: false },
    /** 表格列的固定按钮（图表系列传 false） */
    showFixed: { type: Boolean, default: false },
    /**
     * 是否显示字段名小标签（如 `cap` / `dnap`）。
     *
     * 编辑器要它（配置时靠字段定位），渲染器的访客看不懂内部字段名，传 false。
     */
    showField: { type: Boolean, default: true },
    /**
     * 是否显示「显隐」圆点。
     *
     * 只有显隐真的有意义时才给（图表系列 / 表格列 / 有 visible 语义的列表）；
     * 纯顺序列表（数据项、步骤）藏起来，少一个看不懂的圆点。
     */
    showVisible: { type: Boolean, default: true },
    emptyText: { type: String, default: '还没有可排序的项' },
    /** 拖拽类型前缀：同一面板内按节区分，避免跨节误命中 */
    dragTypePrefix: { type: String, default: 'CANVAS_ORDER' },
    onReorder: {
      type: Function as PropType<(sectionIndex: number, from: number, to: number) => void>,
      required: true,
    },
    onToggleVisible: {
      type: Function as PropType<(sectionIndex: number, index: number) => void>,
      required: true,
    },
    /** 拖动分组头调整「节与节」的顺序（图表之间）；不传则分组头不可拖 */
    onReorderSection: { type: Function as PropType<(from: number, to: number) => void>, default: undefined },
    onToggleFixed: {
      type: Function as PropType<(index: number, fixed: 'left' | 'right') => void>,
      default: undefined,
    },
    /** 拖拽开始（用于记一条撤销历史） */
    onDragStart: { type: Function as PropType<() => void>, default: undefined },
    /**
     * 宿主的拖拽包装组件（可选）。
     *
     * 编辑器里有 `DndProvider`，用 vue3-dnd 的 `SortableRow`——它才是画布内唯一可靠的拖拽实现
     * （原生 draggable 会被 dnd backend 接管）。渲染器没有 DndProvider，不传，退回内置指针拖动。
     *
     * 约定：接收 `{ type, index, draggable, onReorder, onDragStart }`，
     * 默认插槽回传 `{ drag }`（挂到把手上）；`index` 是**行在列表中的位置**，不是业务下标。
     */
    rowWrapper: { type: Object as PropType<any>, default: undefined },
    onDisableScript: { type: Function as PropType<() => void>, default: undefined },
    onClose: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props) {
    const dragging = ref('');
    /**
     * 指针拖动：**不用 HTML5 draggable**。
     *
     * `draggable + dragstart` 依赖浏览器原生拖放，在编辑器里会被画布 DndProvider、
     * 面板重渲染等打断（表现就是「抓着握把手拖不动」）。指针事件只依赖 pointer，
     * 用 `elementFromPoint` 找落点，宿主环境怎么重渲染都不影响。
     */
    /** section = 原始下标（data-order-section）；position = 当前显示位置（重排后两者不同） */
    type DragSource = { kind: 'row' | 'section'; section: number; index: number; position: number };
    const pointerDrag = ref<DragSource | null>(null);
    const pointerOver = ref<DragSource | null>(null);
    /**
     * 拖动鬼影：克隆被拖的那一行，跟随指针。
     *
     * 没有 DndProvider 的宿主（renderer）用不了 vue3-dnd 的 preview 连接器，
     * 但视觉需求一样 —— 整行跟着走，而不是只有握把。
     */
    let dragGhost: HTMLElement | null = null;
    let ghostOffset = { x: 0, y: 0 };

    const removeGhost = () => {
      dragGhost?.remove();
      dragGhost = null;
    };

    const moveGhost = (event: PointerEvent) => {
      if (!dragGhost) return;
      dragGhost.style.transform = `translate3d(${event.clientX - ghostOffset.x}px, ${event.clientY - ghostOffset.y}px, 0)`;
    };

    const createGhost = (element: HTMLElement, event: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      const clone = element.cloneNode(true) as HTMLElement;
      clone.style.cssText = [
        'position:fixed',
        'left:0',
        'top:0',
        'width:' + rect.width + 'px',
        'pointer-events:none',
        // 必须压过浮动条 / 排序面板（10030）与页面定制面板（10040），否则拖动鬼影会掉到面板下面
        'z-index:10060',
        'opacity:0.9',
        'transform-origin:top left',
        'box-shadow:0 8px 24px rgba(0,0,0,0.18)',
        'border-radius:6px',
        'background:var(--background-color, #fff)',
      ].join(';');
      document.body.appendChild(clone);
      dragGhost = clone;
      ghostOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      moveGhost(event);
    };

    const parseTarget = (element: HTMLElement): DragSource | null => {
      const rowKey = element.closest('[data-order-row]')?.getAttribute('data-order-row');
      if (rowKey) {
        const [sectionText, indexText] = rowKey.split(':');
        const section = Number(sectionText);
        const index = Number(indexText);
        const positionText = element.closest('[data-order-row]')?.getAttribute('data-section-position');
        const position = Number(positionText ?? section);
        if (Number.isInteger(section) && Number.isInteger(index)) return { kind: 'row', section, index, position };
      }
      const sectionElement = element.closest('[data-order-section]') as HTMLElement | null;
      const sectionKey = sectionElement?.getAttribute('data-order-section');
      if (sectionKey) {
        const section = Number(sectionKey);
        const position = Number(sectionElement?.getAttribute('data-order-position') ?? section);
        if (Number.isInteger(section)) return { kind: 'section', section, index: 0, position };
      }
      return null;
    };

    const sameDragTarget = (a: DragSource | null, b: DragSource | null) =>
      a === b || (a != null && b != null && a.kind === b.kind && a.section === b.section && a.index === b.index);

    const stopPointerDrag = () => {
      pointerDrag.value = null;
      pointerOver.value = null;
      dragging.value = '';
      removeGhost();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointerDrag);
      window.removeEventListener('pointercancel', cancelPointerDrag);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!pointerDrag.value) return;
      event.preventDefault();
      moveGhost(event);
      const hit = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
      pointerOver.value = hit ? parseTarget(hit) : null;
    };

    const beginPointerDrag = (event: PointerEvent, source: DragSource) => {
      if (props.scriptLocked || event.button !== 0) return;
      // 行内按钮（色点 / 固定 / 箭头）有自己的点击行为，不启动拖动
      if ((event.target as HTMLElement)?.closest('button')) return;
      event.preventDefault();
      pointerDrag.value = source;
      pointerOver.value = source;
      dragging.value =
        source.kind === 'section'
          ? `${props.dragTypePrefix}-section:${source.section}:0`
          : `${props.dragTypePrefix}:${source.section}:${source.index}`;
      // 整行 / 整节跟随：没有 dnd 的宿主靠克隆节点做鬼影
      const target = event.target as HTMLElement | null;
      const ghostSource =
        source.kind === 'section'
          ? (target?.closest('[data-order-section]') as HTMLElement | null)
          : (target?.closest('[data-order-row]') as HTMLElement | null);
      if (ghostSource) createGhost(ghostSource, event);
      // 一次手势只记一条历史
      props.onDragStart?.();
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', finishPointerDrag);
      window.addEventListener('pointercancel', cancelPointerDrag);
    };

    const cancelPointerDrag = () => stopPointerDrag();

    /** 松手：把「起点 → 落点」交给调用方（与点击箭头走同一个 onReorder） */
    function finishPointerDrag() {
      const from = pointerDrag.value;
      const to = pointerOver.value;
      stopPointerDrag();
      if (!from || !to || sameDragTarget(from, to)) return;

      if (from.kind === 'section') {
        // 拖到目标节的标题**或它的任意行**都算落在这一节：标题只有一行高，只认标题几乎拖不中
        if (to.position === from.position) return;
        // 传给调用方的是**位置**：调用方按展示顺序挪一位，与原始下标无关
        props.onReorderSection?.(from.position, to.position);
        return;
      }
      // 行：图表内只在同一节里换序；扁平模式节索引恒为 0
      if (!props.flat && to.section !== from.section) return;
      if (to.kind !== 'row') return;
      props.onReorder(from.section, from.index, to.index);
    }

    onBeforeUnmount(stopPointerDrag);

    const panelStyle = computed(() => ({
      ...(props.anchor.flipDown
        ? { bottom: '100%', marginBottom: '6px', top: 'auto' }
        : { top: '100%', marginTop: '6px', bottom: 'auto' }),
      ...(props.anchor.align === 'left' ? { left: 0, right: 'auto' } : { right: 0, left: 'auto' }),
    }));

    const canMove = (section: OrderSection, row: OrderRow, direction: -1 | 1) => {
      if (props.scriptLocked) return false;
      const position = section.rows.indexOf(row);
      const target = position + direction;
      return target >= 0 && target < section.rows.length;
    };

    const move = (section: OrderSection, row: OrderRow, direction: -1 | 1) => {
      if (!canMove(section, row, direction)) return;
      // 点按排序每次都是一次独立操作：先记历史，再挪一行
      props.onDragStart?.();
      const position = section.rows.indexOf(row);
      props.onReorder(section.gridIndex, row.index, section.rows[position + direction].index);
    };

    /** 分组头：只有传了 onReorderSection 才可拖 */
    const renderSectionTitle = (section: OrderSection, position: number) => {
      const canDragSection = Boolean(props.onReorderSection) && !props.scriptLocked && !props.flat;
      const sectionSource: DragSource = { kind: 'section', section: section.gridIndex, index: 0, position };
      const sectionIsOver = pointerDrag.value?.kind === 'section' && pointerOver.value?.position === position;
      return (
        <div
          data-order-section={canDragSection ? section.gridIndex : undefined}
          data-order-position={position}
          class={[sectionTitleClass, sectionIsOver ? rowDraggingClass : ''].join(' ')}
          onPointerdown={(event: PointerEvent) => {
            if (canDragSection) beginPointerDrag(event, sectionSource);
          }}
          onPointerup={finishPointerDrag}
          style={canDragSection ? { cursor: 'grab' } : undefined}
        >
          {canDragSection ? (
            <span class={gripClass} aria-hidden="true" title="拖拽调整图表顺序">
              <GripVertical size={13} />
            </span>
          ) : null}
          <span class={rowNameClass} title={section.title}>
            {section.title}
          </span>
          <span class={sectionCountClass}>{section.rows.length} 个系列</span>
        </div>
      );
    };

    /** 行内容：把手、色点、名称、字段、固定与上下移 */
    const rowContent = (section: OrderSection, row: OrderRow, drag?: (element: any) => void) => (
      <>
        <span
          ref={(element: any) => {
            if (element && drag) drag(element);
          }}
          class={gripClass}
          aria-hidden="true"
          title="拖拽排序"
        >
          <GripVertical size={13} />
        </span>

        {props.showVisible ? (
          <button
            type="button"
            class={[dotClass, row.visible ? '' : dotOffClass].join(' ')}
            style={row.visible && row.color ? { background: row.color } : undefined}
            aria-label={row.visible ? '隐藏该项' : '显示该项'}
            title={row.visible ? '显示中，点击隐藏' : '已隐藏，点击显示'}
            onClick={() => props.onToggleVisible(section.gridIndex, row.index)}
          />
        ) : null}

        <span class={[rowNameClass, row.visible ? '' : rowHiddenClass].join(' ')} title={row.name}>
          {row.name}
        </span>

        {props.showField && row.field ? <span class={rowChipClass}>{row.field}</span> : null}
        {row.typeLabel ? <span class={rowChipClass}>{row.typeLabel}</span> : null}

        {props.showFixed ? (
          <>
            <button
              type="button"
              class={
                row.fixed === 'left' ? [rowIconButtonClass, rowIconButtonActiveClass].join(' ') : rowIconButtonClass
              }
              aria-pressed={row.fixed === 'left'}
              aria-label="固定在左侧"
              title={row.fixed === 'left' ? '已固定在左侧，点击取消' : '固定在左侧'}
              onClick={() => props.onToggleFixed?.(row.index, 'left')}
            >
              <ArrowLeftToLine size={11} strokeWidth={row.fixed === 'left' ? 2.4 : 1.8} />
            </button>
            <button
              type="button"
              class={
                row.fixed === 'right' ? [rowIconButtonClass, rowIconButtonActiveClass].join(' ') : rowIconButtonClass
              }
              aria-pressed={row.fixed === 'right'}
              aria-label="固定在右侧"
              title={row.fixed === 'right' ? '已固定在右侧，点击取消' : '固定在右侧'}
              onClick={() => props.onToggleFixed?.(row.index, 'right')}
            >
              <ArrowRightToLine size={11} strokeWidth={row.fixed === 'right' ? 2.4 : 1.8} />
            </button>
          </>
        ) : null}

        <button
          type="button"
          class={rowIconButtonClass}
          aria-label="上移"
          title="上移"
          disabled={!canMove(section, row, -1)}
          onClick={() => move(section, row, -1)}
        >
          <ArrowUp size={11} />
        </button>
        <button
          type="button"
          class={rowIconButtonClass}
          aria-label="下移"
          title="下移"
          disabled={!canMove(section, row, 1)}
          onClick={() => move(section, row, 1)}
        >
          <ArrowDown size={11} />
        </button>
      </>
    );

    const renderRow = (section: OrderSection, row: OrderRow, sectionPosition: number) => {
      const position = section.rows.indexOf(row);
      const inner = (drag?: (element: any) => void, isDragging = false) => {
        // 注入 Wrapper 时拖拽由 dnd 接管，这里只负责外观；否则用内置指针拖动
        const pointerProps = props.rowWrapper
          ? {}
          : {
              onPointerdown: (event: PointerEvent) =>
                beginPointerDrag(event, {
                  kind: 'row',
                  section: section.gridIndex,
                  index: row.index,
                  position: sectionPosition,
                }),
              onPointerup: finishPointerDrag,
            };
        const pointerActive =
          !props.rowWrapper &&
          pointerDrag.value?.kind === 'row' &&
          pointerDrag.value.section === section.gridIndex &&
          pointerDrag.value.index === row.index;
        return (
          <div
            data-order-row={`${section.gridIndex}:${row.index}`}
            data-section-position={sectionPosition}
            class={[rowClass, isDragging || pointerActive ? rowDraggingClass : ''].join(' ')}
            {...pointerProps}
          >
            {rowContent(section, row, drag)}
          </div>
        );
      };

      // 宿主注入了包装组件（编辑器：vue3-dnd）时，位置语义是「行在列表中的位置」
      const Wrapper = props.rowWrapper;
      if (Wrapper) {
        return (
          <Wrapper
            key={`${section.gridIndex}-${row.index}`}
            type={props.dragTypePrefix}
            index={position}
            draggable={!props.scriptLocked}
            onDragStart={props.onDragStart}
            onReorder={(from: number, to: number) =>
              props.onReorder(section.gridIndex, section.rows[from].index, section.rows[to].index)
            }
          >
            {({ drag, isDragging }: { drag: (element: any) => void; isDragging?: boolean }) =>
              inner(drag, isDragging ?? false)
            }
          </Wrapper>
        );
      }
      return <div key={`${section.gridIndex}-${row.index}`}>{inner()}</div>;
    };

    return () => {
      const sections: OrderSection[] = props.flat ? [{ gridIndex: 0, title: '', rows: props.rows }] : props.sections;
      const total = sections.reduce((sum, section) => sum + section.rows.length, 0);
      return (
        <div
          class={panelClass}
          data-canvas-order-panel=""
          style={panelStyle.value}
          onClick={(e: MouseEvent) => e.stopPropagation()}
        >
          <div class={panelHeaderClass}>
            <span style={{ flex: 1 }}>{props.title}</span>
            <button
              type="button"
              class={rowIconButtonClass}
              aria-label="关闭"
              title="关闭"
              onClick={() => props.onClose?.()}
            >
              <X size={11} />
            </button>
          </div>

          {props.scriptLocked ? (
            <div class={panelWarningClass}>
              <span style={{ flex: 1 }}>已启用结构脚本，数据由脚本生成，排序不会生效。</span>
              {props.canDisableScript ? (
                <button
                  type="button"
                  style={{
                    flexShrink: 0,
                    cursor: 'pointer',
                    border: '1px solid currentColor',
                    borderRadius: '4px',
                    background: 'transparent',
                    color: 'inherit',
                    font: 'inherit',
                    fontSize: '10.5px',
                    padding: '0 4px',
                  }}
                  onClick={() => props.onDisableScript?.()}
                >
                  关闭脚本
                </button>
              ) : null}
            </div>
          ) : null}

          <div class={panelBodyClass}>
            {total === 0 ? <div class={panelEmptyClass}>{props.emptyText}</div> : null}
            {sections.map((section, position) => (
              <div key={section.gridIndex} class={sectionBlockClass}>
                {props.flat ? null : renderSectionTitle(section, position)}
                {section.rows.map((row) => renderRow(section, row, position))}
              </div>
            ))}
          </div>

          <div class={panelFooterClass}>
            {props.showFixed
              ? '拖拽调顺序；点色点隐藏/显示；箭头固定左右；列宽在属性面板'
              : '拖拽调顺序；点色点隐藏/显示；颜色与坐标轴在属性面板'}
          </div>
        </div>
      );
    };
  },
});
