import {
  computed,
  defineComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  Teleport,
  type PropType,
} from 'vue';
import {
  TOOL_BAR_HEIGHT,
  intersectsBounds,
  resolveCanvasToolAnchor,
  type AnchorBounds,
  type AnchorRect,
} from './anchor';
import {
  ORDER_PANEL_MAX_HEIGHT,
  ORDER_PANEL_WIDTH,
  barClass,
  barHintClass,
  MAX_INPUT_WIDTH,
  MIN_INPUT_WIDTH,
  nameClass,
  nameEditableClass,
  nameInputClass,
  nameMirrorClass,
} from './styles';

/**
 * 画布浮动条外壳：只负责**摆放**与名称，按钮内容与排序面板由插槽传入。
 *
 * editor 与 renderer 的按钮集合不同（编辑器有 AI / 复制 / 删除 / 改名，访客端有隐藏），
 * 所以外壳统一、内容各自决定；这样才能保证「条摆在哪、面板怎么展开」永远一致。
 */
export default defineComponent({
  name: 'CanvasToolBar',
  props: {
    /** 被选中元素的视口矩形；为 null 不渲染 */
    rect: { type: Object as PropType<AnchorRect | null>, default: null },
    /**
     * 允许浮动条活动的区域（中间画布区）。给了就必须全部落在其中，
     * 否则元素贴边时浮动条会盖到左右属性面板上。
     */
    bounds: { type: Object as PropType<AnchorBounds | null>, default: null },
    name: { type: String, default: '' },
    /** 名称点击回调；不传则名称只展示不可编辑 */
    onRename: { type: Function as PropType<() => void>, default: undefined },
    /** 名称旁的额外提示（如「仅本机」） */
    hint: { type: String, default: '' },
    /** 可见性：预览 / 无选中时外部可直接不渲染 */
    visible: { type: Boolean, default: true },
    /**
     * 挂载到 body。
     *
     * ⚠️ 必须默认开启：编辑器画布外层带 `transform: translate(...)`（画布平移），
     * 而 `transform` 会成为 `position: fixed` 的包含块 —— 不 Teleport 的话浮动条会整体偏移。
     * 只有确认祖先链上没有 transform 时才可关掉。
     */
    teleport: { type: Boolean, default: true },
  },
  emits: ['update:renaming', 'commitRename'],
  setup(props, { slots, emit }) {
    const barRef = ref<HTMLElement | null>(null);
    const barWidth = ref(0);
    const renaming = ref(false);
    const draft = ref('');
    const inputRef = ref<HTMLInputElement | null>(null);
    /** 编辑态输入框宽度：跟着名称长度走，短名称不留一片空白 */
    const mirrorRef = ref<HTMLElement | null>(null);
    const inputWidth = ref(MIN_INPUT_WIDTH);

    const anchor = computed(() =>
      resolveCanvasToolAnchor(props.rect, {
        viewportWidth: window.innerWidth,
        barWidth: barWidth.value,
        bounds: props.bounds,
        panelWidth: ORDER_PANEL_WIDTH,
      }),
    );

    /**
     * 面板朝上还是朝下：按**可用空间**决定，而不是跟着条的翻转走。
     * 面板最高 360px，下方放不下就向上开，否则贴底时会被视口裁掉。
     */
    const panelFlipUp = computed(() => {
      const current = anchor.value;
      if (!current) return false;
      if (!props.bounds) return current.flipDown;
      const barTop = current.bar.top;
      const roomBelow = props.bounds.bottom - 8 - (barTop + TOOL_BAR_HEIGHT + 6);
      return roomBelow < ORDER_PANEL_MAX_HEIGHT;
    });

    const barStyle = computed(() => {
      const current = anchor.value;
      if (!current) return {};
      const { top, left, right } = current.bar;
      return {
        top: `${top}px`,
        ...(left === undefined ? {} : { left: `${left}px`, right: 'auto' }),
        ...(right === undefined ? {} : { right: `${right}px`, left: 'auto' }),
      };
    });

    /**
     * 输入框自适应宽度：用一个同字体的隐藏 span 量当前文字，
     * 夹在 [56, 132] 之间。固定宽度对「Select」这种短名会留一大片空白，
     * 对中文长名又会截断，两边都不好看。
     */
    const measureInput = () => {
      const text = mirrorRef.value?.offsetWidth ?? 0;
      // 左右内边距 6×2 + 边框 1×2 + 一个字符的光标余量
      const next = Math.min(Math.max(text + 20, MIN_INPUT_WIDTH), MAX_INPUT_WIDTH);
      if (Math.abs(next - inputWidth.value) > 0.5) inputWidth.value = next;
    };

    const measure = () => {
      const next = barRef.value?.offsetWidth ?? 0;
      // 只在宽度真的变了才写：offsetWidth 读取会触发布局，每次更新都写会造成抖动
      if (next !== barWidth.value) barWidth.value = next;
      if (renaming.value) measureInput();
    };

    // 条内容随选中项变化，宽度要重测才能判断是否需要左对齐
    const remeasure = () => nextTick(measure);

    const startRename = () => {
      if (!props.onRename) return;
      draft.value = props.name;
      renaming.value = true;
      emit('update:renaming', true);
      nextTick(() => {
        // 先量再聚焦：否则第一帧按默认宽度渲染，会看到输入框跳一下
        measureInput();
        inputRef.value?.focus();
        inputRef.value?.select();
      });
    };

    const commitRename = () => {
      if (!renaming.value) return;
      renaming.value = false;
      emit('update:renaming', false);
      const next = draft.value.trim();
      if (!next || next === props.name) return;
      emit('commitRename', next);
    };

    const cancelRename = () => {
      renaming.value = false;
      emit('update:renaming', false);
    };

    const onKeydown = (event: KeyboardEvent) => {
      // 画布本身有快捷键：编辑名称时不能让按键继续冒泡，否则输入会触发撤销 / 删除
      event.stopPropagation();
      if (event.key === 'Enter') {
        event.preventDefault();
        commitRename();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancelRename();
      }
    };

    onMounted(measure);
    /**
     * 按钮数会随选中项变化（ChartPro / TablePro 各有专属入口），
     * 宽度变了就必须重测，否则「条比元素宽 → 改左对齐」会用旧值算错位置。
     */
    onUpdated(measure);
    onBeforeUnmount(() => {
      barWidth.value = 0;
    });

    return () => {
      if (!props.visible || !props.rect || !anchor.value) return null;
      // 元素被平移 / 滚动出可视区：条会悬在区边缘、指向看不见的元素，直接不渲染
      if (!intersectsBounds(props.rect, props.bounds)) return null;
      const current = anchor.value;
      const content = (
        <div ref={barRef} class={barClass} style={barStyle.value} data-canvas-tool-bar="">
          {renaming.value ? (
            <>
              {/* 隐藏镜像：与输入框同字体，只用来量文字宽度 */}
              <span ref={mirrorRef} class={nameMirrorClass} aria-hidden="true">
                {draft.value || ' '}
              </span>
              <input
                ref={inputRef}
                class={nameInputClass}
                style={{ width: `${inputWidth.value}px` }}
                value={draft.value}
                onInput={(event: Event) => (draft.value = (event.target as HTMLInputElement).value)}
                onKeydown={onKeydown}
                onBlur={commitRename}
                onClick={(event: MouseEvent) => event.stopPropagation()}
              />
            </>
          ) : (
            <span
              class={[nameClass, props.onRename ? nameEditableClass : ''].join(' ')}
              title={props.onRename ? `${props.name}（点击重命名）` : props.name}
              onClick={
                props.onRename
                  ? (event: MouseEvent) => {
                      event.stopPropagation();
                      startRename();
                    }
                  : undefined
              }
            >
              {props.name}
            </span>
          )}

          {slots.default?.()}
          {props.hint ? <span class={barHintClass}>{props.hint}</span> : null}

          {/* 排序面板是浮动条的子节点：位置随条一起翻转，不再固定在视口角落 */}
          {slots.panel?.({ align: current.panelAlign, flipDown: panelFlipUp.value })}
        </div>
      );
      return props.teleport ? <Teleport to="body">{content}</Teleport> : content;
    };
  },
});
