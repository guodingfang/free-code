import { computed, defineComponent, ref, type PropType } from 'vue';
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
    onDisableScript: { type: Function as PropType<() => void>, default: undefined },
    onClose: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props) {
    const dragging = ref('');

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

    const onDropTo = (section: OrderSection, row: OrderRow) => {
      const payload = dragging.value;
      dragging.value = '';
      if (!payload) return;
      const [type, sectionText, indexText] = payload.split(':');
      if (type !== props.dragTypePrefix) return;
      const fromSection = Number(sectionText);
      const fromIndex = Number(indexText);
      if (!Number.isInteger(fromSection) || !Number.isInteger(fromIndex)) return;
      // 图表内只在同一节里换序；扁平模式节索引恒为 0
      if (!props.flat && fromSection !== section.gridIndex) return;
      props.onReorder(section.gridIndex, fromIndex, row.index);
    };

    /** 分组头：只有传了 onReorderSection 才可拖 */
    const renderSectionTitle = (section: OrderSection) => {
      const canDragSection = Boolean(props.onReorderSection) && !props.scriptLocked && !props.flat;
      const dragKey = `${props.dragTypePrefix}-section:${section.gridIndex}:0`;
      return (
        <div
          class={sectionTitleClass}
          draggable={canDragSection}
          onDragstart={() => {
            if (!canDragSection) return;
            props.onDragStart?.();
            dragging.value = dragKey;
          }}
          onDragend={() => (dragging.value = '')}
          onDragover={(event: DragEvent) => {
            if (canDragSection) event.preventDefault();
          }}
          onDrop={() => {
            const payload = dragging.value;
            dragging.value = '';
            if (!payload?.startsWith(`${props.dragTypePrefix}-section:`)) return;
            const from = Number(payload.split(':')[1]);
            if (Number.isInteger(from) && from !== section.gridIndex) {
              props.onReorderSection?.(from, section.gridIndex);
            }
          }}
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

    const renderRow = (section: OrderSection, row: OrderRow) => (
      <div
        key={`${section.gridIndex}-${row.index}`}
        class={[
          rowClass,
          dragging.value === `${props.dragTypePrefix}:${section.gridIndex}:${row.index}` ? rowDraggingClass : '',
        ].join(' ')}
        draggable={!props.scriptLocked}
        onDragstart={() => {
          if (props.scriptLocked) return;
          // 一次手势只记一条历史：hover 型拖拽会反复触发 reorder
          props.onDragStart?.();
          dragging.value = `${props.dragTypePrefix}:${section.gridIndex}:${row.index}`;
        }}
        onDragend={() => (dragging.value = '')}
        onDragover={(event: DragEvent) => event.preventDefault()}
        onDrop={() => onDropTo(section, row)}
      >
        <span class={gripClass} aria-hidden="true" title="拖拽排序">
          <GripVertical size={13} />
        </span>

        <button
          type="button"
          class={[dotClass, row.visible ? '' : dotOffClass].join(' ')}
          style={row.visible && row.color ? { background: row.color } : undefined}
          aria-label={row.visible ? '隐藏该项' : '显示该项'}
          title={row.visible ? '显示中，点击隐藏' : '已隐藏，点击显示'}
          onClick={() => props.onToggleVisible(section.gridIndex, row.index)}
        />

        <span class={[rowNameClass, row.visible ? '' : rowHiddenClass].join(' ')} title={row.name}>
          {row.name}
        </span>

        {row.field ? <span class={rowChipClass}>{row.field}</span> : null}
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
      </div>
    );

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
            {sections.map((section) => (
              <div key={section.gridIndex}>
                {props.flat ? null : renderSectionTitle(section)}
                {section.rows.map((row) => renderRow(section, row))}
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
