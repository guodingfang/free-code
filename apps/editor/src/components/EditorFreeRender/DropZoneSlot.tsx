import { defineComponent, onBeforeUnmount, ref } from 'vue';
import type { PropType } from 'vue';
import {
  CirclePlus,
  CircleSlash,
  LayoutList,
  LayoutTemplate,
  PanelBottom,
  PanelBottomDashed,
  PanelTop,
  PanelTopDashed,
  SquareDashed,
} from '@free-code/icons';
import { cn } from '@/utils/cn';

/**
 * 画布拖入区：层级用主题色深浅表示（depth 每深一层多掺一点主题色），嵌套关系不必画线。
 * 图标按插槽类型区分，空槽用虚线版、有内容用实线版；悬停 / 拖拽悬停 / 禁止时换成动作图标（＋ / ⊘）。
 * 颜色随深度算，只能内联（主题色深浅是运行时数据，不是静态 class）。
 */
const INDENT_BASE = 12;
const INDENT_STEP = 12;
const INDENT_MAX_DEPTH = 6;

export type DropSlotKind = 'header' | 'footer' | 'content' | 'root' | 'other';

const solidIcons: Record<DropSlotKind, any> = {
  header: PanelTop,
  footer: PanelBottom,
  content: LayoutList,
  root: LayoutTemplate,
  other: SquareDashed,
};

const dashedIcons: Record<DropSlotKind, any> = {
  header: PanelTopDashed,
  footer: PanelBottomDashed,
  content: LayoutList,
  root: LayoutTemplate,
  other: SquareDashed,
};

/** 第 N 层的主题色占比：越深越浓 */
const depthTint = (depth: number) => Math.min(4 + depth * 4, 24);

/**
 * 拖入区在画布内部渲染，那里有一层 ThemeProvider 会用页面样式集重写 --primary-color 等 token。
 * 颜色统一取 #editor 上固化的编辑器侧变量（见 style/tailwind.css），兜底才是页面侧同名 token。
 */
const CHROME_PRIMARY = 'var(--editor-chrome-primary, var(--primary-color))';
const CHROME_DANGER = 'var(--editor-chrome-danger, var(--danger-color))';
const CHROME_BORDER = 'var(--editor-chrome-border, var(--border-color))';
const CHROME_FOREGROUND = 'var(--editor-chrome-foreground, var(--foreground-color))';
const CHROME_FOREGROUND_SECONDARY = 'var(--editor-chrome-foreground-secondary, var(--foreground-color-secondary))';

export default defineComponent({
  name: 'EditorDropZoneSlotView',
  props: {
    placeholder: { type: String, default: undefined },
    dragName: { type: String, default: undefined },
    isOver: { type: Boolean, default: false },
    canDrop: { type: Boolean, default: false },
    parentLabel: { type: String, default: undefined },
    minHeight: { type: String, default: undefined },
    /** 插槽已有子元素：收成较矮的追加条 */
    hasChildren: { type: Boolean, default: false },
    /** 是否有拖拽正在进行（不要求悬停在本区） */
    dragging: { type: Boolean, default: false },
    /** 嵌套深度：0 是根级元素 */
    depth: { type: Number, default: 0 },
    slotKind: { type: String as PropType<DropSlotKind>, default: 'other' },
    /** 空页面这种大面积拖入区 */
    large: { type: Boolean, default: false },
    hint: { type: String, default: undefined },
  },
  setup(props) {
    const hovered = ref(false);
    const onEnter = () => {
      hovered.value = true;
    };
    const onLeave = () => {
      hovered.value = false;
    };
    onBeforeUnmount(onLeave);

    return () => {
      const forbidden = props.isOver && props.canDrop === false;
      const over = Boolean(props.isOver) && !forbidden;
      const dragActive = Boolean(props.dragging) && !over && !forbidden;
      const filled = Boolean(props.hasChildren) && !props.large;
      const depth = Math.max(0, Math.min(props.depth || 0, INDENT_MAX_DEPTH));
      const state = forbidden ? 'forbidden' : over ? 'over' : hovered.value || dragActive ? 'active' : 'idle';

      const tint = depthTint(depth);
      const lift = hovered.value || dragActive;
      /** 悬停 / 拖拽时改用「流光」描边：静态虚线换成会流动的 1px 光带 */
      const flowing = !forbidden && (lift || over);
      const backgroundColor = forbidden
        ? 'color-mix(in srgb, ' + CHROME_DANGER + ' 6%, transparent)'
        : over
          ? 'color-mix(in srgb, ' + CHROME_PRIMARY + ' 14%, transparent)'
          : `color-mix(in srgb, ${CHROME_PRIMARY} ${lift ? tint + 5 : tint}%, transparent)`;
      // 流光态下虚线和光带会叠成「双线」，所以把边框本身让出来：
      // 边框改实线且透明，只留下盖在它上面的 1px 光带 —— 一条干净的、会流动的细边。
      const borderColor = forbidden
        ? CHROME_DANGER
        : flowing
          ? 'transparent'
          : `color-mix(in srgb, ${CHROME_PRIMARY} ${16 + depth * 8}%, ${CHROME_BORDER})`;
      const color = forbidden
        ? CHROME_DANGER
        : over
          ? CHROME_PRIMARY
          : lift
            ? CHROME_FOREGROUND
            : CHROME_FOREGROUND_SECONDARY;

      const targetLabel = props.parentLabel || '此处';
      const dragLabel = props.dragName;
      const label = forbidden
        ? `「${dragLabel || '组件'}」不能放入「${targetLabel}」`
        : over
          ? dragLabel
            ? `放入「${dragLabel}」到「${targetLabel}」`
            : `放入「${targetLabel}」`
          : filled
            ? `追加到「${targetLabel}」`
            : `拖入到「${targetLabel}」`;

      const kind = props.slotKind || 'other';
      const Icon: any = forbidden
        ? CircleSlash
        : over
          ? CirclePlus
          : ((filled ? solidIcons : dashedIcons)[kind] ?? SquareDashed);
      const iconSize = props.large ? 22 : filled ? 13 : 14;

      return (
        <div
          data-state={state}
          data-depth={depth}
          onMouseenter={onEnter}
          onMouseleave={onLeave}
          class={cn(
            'group relative flex w-full box-border flex-1 items-center border border-dashed transition-[background-color,border-color,color,box-shadow,transform] duration-150 select-none',
            props.large
              ? 'flex-col justify-center gap-3 rounded-xl px-6 py-8 text-[13px]'
              : filled
                ? 'gap-1.5 rounded-md px-3 text-[11.5px]'
                : 'gap-2 rounded-lg px-3 text-[12.5px] font-medium',
            props.large ? '' : 'justify-start',
            forbidden ? 'cursor-not-allowed' : 'cursor-default',
          )}
          style={{
            minHeight: props.minHeight || '100%',
            paddingLeft: props.large ? undefined : INDENT_BASE + depth * INDENT_STEP,
            backgroundColor,
            borderColor,
            borderStyle: flowing ? 'solid' : undefined,
            color,
            boxShadow: over ? `0 0 0 3px color-mix(in srgb, ${CHROME_PRIMARY} 12%, transparent)` : undefined,
            // 悬停时整块轻微上浮 1px：不参与布局，只做「可以放这里」的即时反馈
            transform: over ? 'translateY(-1px)' : undefined,
          }}
        >
          {flowing ? (
            <span
              aria-hidden="true"
              class="dropzone-flow pointer-events-none absolute rounded-[inherit]"
              style={{
                // 盖住元素自身的 1px 边框再往内 1px，得到一条 2px 的光带（1px 太细，动起来看不出来）
                inset: '-1px',
                padding: '2px',
                // 给光带加一点向外扩散的辉光，扫过时才有「光」的感觉
                filter: 'drop-shadow(0 0 3px color-mix(in srgb, ' + CHROME_PRIMARY + ' 45%, transparent))',
                // 悬停可放时流光加速，作为「松手就会落在这」的提示
                animationDuration: over ? '1.4s' : undefined,
                mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                maskComposite: 'exclude',
                WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                WebkitMaskComposite: 'xor',
              }}
            />
          ) : null}
          <Icon
            size={iconSize}
            stroke-width={1.75}
            class={cn('shrink-0 transition-transform duration-150', over ? 'scale-110' : '')}
          />
          {props.large ? (
            <>
              <span class="max-w-full text-center text-[14px] font-medium">
                {props.placeholder || '拖入组件到页面'}
              </span>
              {props.hint ? (
                <span
                  class="max-w-full text-center text-[11.5px] font-normal leading-[1.6]"
                  style={{ color: CHROME_FOREGROUND_SECONDARY }}
                >
                  {props.hint}
                </span>
              ) : null}
            </>
          ) : (
            <span class="min-w-0 truncate">{label}</span>
          )}
        </div>
      );
    };
  },
});
