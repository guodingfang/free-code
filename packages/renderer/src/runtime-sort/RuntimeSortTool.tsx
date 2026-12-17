import { computed, defineComponent, nextTick, onBeforeUnmount, onMounted, ref, type PropType } from 'vue';
import { css } from '@emotion/css';
import { ArrowDown, ArrowUp, EyeOff, ListTree } from '@free-code/icons';
import { orderableListsOf } from '@free-code/ui/src/CanvasTool';
import { CanvasToolBar, barButtonClass } from '@free-code/ui/src/CanvasTool';
import type { AnchorRect } from '@free-code/ui/src/CanvasTool';

const boxClass = css({
  position: 'fixed',
  zIndex: 10020,
  pointerEvents: 'none',
  boxSizing: 'border-box',
  borderRadius: '4px',
  transition: 'top 0.1s, left 0.1s, width 0.1s, height 0.1s',
});

const hoverClass = css({ border: '1px dashed var(--primary-color, #3185dc)' });

const selectedClass = css({
  border: '2px solid var(--primary-color, #3185dc)',
  backgroundColor: 'color-mix(in srgb, var(--primary-color, #3185dc) 6%, transparent)',
});

/** 命中自己这套 UI（浮动条 / 面板）时放行，否则按钮点不动 */
const OWN_ATTR = 'data-canvas-tool-ui';

function isOwnUi(target: EventTarget | null): boolean {
  let node = target as HTMLElement | null;
  while (node && node !== document.body) {
    if (node.hasAttribute?.(OWN_ATTR) || node.hasAttribute?.('data-canvas-tool-bar')) return true;
    if (node.hasAttribute?.('data-canvas-order-panel')) return true;
    node = node.parentElement;
  }
  return false;
}

function resolveTargetId(target: EventTarget | null): string {
  let node = target as HTMLElement | null;
  while (node && node !== document.body) {
    if (isOwnUi(node)) return '';
    const id = node.getAttribute?.('data-id');
    if (id) return id;
    node = node.parentElement;
  }
  return '';
}

/**
 * 访客调整模式的画布浮层：浮动条外壳与排序面板来自 `@free-code/ui/src/CanvasTool`，
 * 与编辑器共用同一套摆放规则；这里只提供访客端特有的按钮（隐藏）与内部排序入口。
 */
export default defineComponent({
  name: 'RuntimeSortTool',
  props: {
    selectableIds: { type: Object as PropType<ReadonlySet<string>>, required: true },
    nameOf: { type: Function as PropType<(id: string) => string>, required: true },
    canMoveUp: { type: Function as PropType<(id: string) => boolean>, required: true },
    canMoveDown: { type: Function as PropType<(id: string) => boolean>, required: true },
    onMoveUp: { type: Function as PropType<(id: string) => void>, required: true },
    onMoveDown: { type: Function as PropType<(id: string) => void>, required: true },
    onHide: { type: Function as PropType<(id: string) => void>, required: true },
    typeOf: { type: Function as PropType<(id: string) => string>, required: true },
    onOpenOrder: { type: Function as PropType<(id: string, key: string) => void>, required: true },
    /** 取某个组件「脚本产出后」的 props，用来判断有哪些内部列表可排 */
    propsOf: { type: Function as PropType<(id: string) => Record<string, any> | null>, required: true },
    /**
     * 选中项变化（含清空）。
     * 内部排序浮层挂在 Dock 上，靠这个回调在切选中项时收起，
     * 否则点了别的组件、图表排序面板还留在屏幕上。
     */
    onSelectedChange: { type: Function as PropType<(id: string) => void>, default: undefined },
  },
  setup(props, { slots }) {
    const selectedId = ref('');
    const hoverId = ref('');
    const selectedRect = ref<AnchorRect | null>(null);
    const hoverRect = ref<AnchorRect | null>(null);

    const rectOf = (id: string): AnchorRect | null => {
      const target = document.querySelector(`[data-id="${CSS.escape(id)}"]`) as HTMLElement | null;
      if (!target) return null;
      const rect = target.getBoundingClientRect();
      return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
    };

    const applySelectedId = (id: string) => {
      selectedId.value = id;
      props.onSelectedChange?.(id);
    };

    const select = (id: string) => {
      applySelectedId(id);
      nextTick(() => {
        selectedRect.value = rectOf(id);
      });
    };

    const resolvesTo = (event: Event) => {
      const id = resolveTargetId(event.target);
      return id && props.selectableIds.has(id) ? id : '';
    };

    const onPointerMove = (event: MouseEvent) => {
      const id = resolvesTo(event);
      if (id === hoverId.value) return;
      hoverId.value = id;
      hoverRect.value = id ? rectOf(id) : null;
    };

    const onPointerLeave = () => {
      hoverId.value = '';
      hoverRect.value = null;
    };

    /**
     * 捕获阶段拦截：调整模式下点击只用于选中，不触发组件自身动作。
     * 自己这套 UI 必须放行，否则面板与浮动条上的按钮收不到点击。
     */
    const onClickCapture = (event: MouseEvent) => {
      if (isOwnUi(event.target)) return;
      const id = resolvesTo(event);
      if (id) {
        event.preventDefault();
        event.stopPropagation();
        select(id);
        return;
      }
      applySelectedId('');
      selectedRect.value = null;
    };

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (!selectedId.value) return;
      applySelectedId('');
      selectedRect.value = null;
    };

    const onViewportChange = () => {
      selectedRect.value = selectedId.value ? rectOf(selectedId.value) : null;
      hoverRect.value = hoverId.value ? rectOf(hoverId.value) : null;
    };

    onMounted(() => {
      document.addEventListener('mousemove', onPointerMove, true);
      document.addEventListener('mouseleave', onPointerLeave, true);
      document.addEventListener('click', onClickCapture, true);
      document.addEventListener('keydown', onKeydown, true);
      // 滚动 / 缩放都会让 fixed 坐标失效，必须跟着重算
      window.addEventListener('scroll', onViewportChange, true);
      window.addEventListener('resize', onViewportChange);
    });

    onBeforeUnmount(() => {
      document.removeEventListener('mousemove', onPointerMove, true);
      document.removeEventListener('mouseleave', onPointerLeave, true);
      document.removeEventListener('click', onClickCapture, true);
      document.removeEventListener('keydown', onKeydown, true);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    });

    const boxStyle = (rect: AnchorRect | null) =>
      rect
        ? { top: `${rect.top}px`, left: `${rect.left}px`, width: `${rect.width}px`, height: `${rect.height}px` }
        : {};

    const act = (handler: (id: string) => void) => {
      const id = selectedId.value;
      if (!id) return;
      handler(id);
      nextTick(() => requestAnimationFrame(onViewportChange));
    };

    const selectedType = computed(() => (selectedId.value ? props.typeOf(selectedId.value) : ''));

    /** 当前选中组件里值得给入口的内部有序列表（与编辑器同一份注册表） */
    const orderableListEntries = computed(() =>
      selectedId.value ? orderableListsOf(selectedType.value, props.propsOf(selectedId.value)) : [],
    );

    return () => (
      <div {...{ [OWN_ATTR]: '' }}>
        {hoverRect.value && hoverId.value !== selectedId.value ? (
          <div class={[boxClass, hoverClass].join(' ')} style={boxStyle(hoverRect.value)} />
        ) : null}

        {selectedRect.value ? (
          <div class={[boxClass, selectedClass].join(' ')} style={boxStyle(selectedRect.value)} />
        ) : null}

        <CanvasToolBar
          rect={selectedRect.value}
          name={selectedId.value ? props.nameOf(selectedId.value) : ''}
          hint="仅本机"
        >
          {{
            default: () => [
              <button
                key="up"
                type="button"
                class={barButtonClass}
                title="上移"
                aria-label="上移"
                disabled={!selectedId.value || !props.canMoveUp(selectedId.value)}
                onClick={() => act(props.onMoveUp)}
              >
                <ArrowUp size={14} />
              </button>,
              <button
                key="down"
                type="button"
                class={barButtonClass}
                title="下移"
                aria-label="下移"
                disabled={!selectedId.value || !props.canMoveDown(selectedId.value)}
                onClick={() => act(props.onMoveDown)}
              >
                <ArrowDown size={14} />
              </button>,
              selectedType.value === 'ChartPro' ? (
                <button
                  key="chart"
                  type="button"
                  class={barButtonClass}
                  title="图表数据排序"
                  aria-label="图表数据排序"
                  onClick={() => props.onOpenOrder(selectedId.value, 'chart')}
                >
                  <ListTree size={14} />
                </button>
              ) : null,
              /* 注册表驱动：任何组件只要有内部有序列表就给入口（与编辑器同一份定义） */
              ...orderableListEntries.value.map((def, index) => (
                <button
                  key={`list-${def.key}-${index}`}
                  type="button"
                  class={barButtonClass}
                  title={def.label}
                  aria-label={def.label}
                  onClick={() => props.onOpenOrder(selectedId.value, def.key)}
                >
                  <ListTree size={14} />
                </button>
              )),
              <button
                key="hide"
                type="button"
                class={barButtonClass}
                title="隐藏该组件"
                aria-label="隐藏该组件"
                onClick={() => act(props.onHide)}
              >
                <EyeOff size={14} />
              </button>,
            ],
            panel: (anchor: { align: 'left' | 'right'; flipDown: boolean }) => slots.orderPanel?.(anchor),
          }}
        </CanvasToolBar>
      </div>
    );
  },
});
