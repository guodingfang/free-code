import { defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { DefineComponent } from 'vue';
import { ElDialog, ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

/** Dialog 自有 props；其余属性（width / append-to-body 等）透传给 el-dialog */
interface DialogProps {
  modelValue?: boolean;
  title?: string;
  autoHeight?: boolean;
  contentPadding?: string;
  contentHeight?: string;
  /** 正文是否由 Dialog 提供滚动容器。内容自管滚动（聊天区 / JsonViewer）时传 false */
  scrollable?: boolean;
  /** 正文一旦溢出（出现滚动条）就把高度钉住，之后内容变矮（切页签 / 加载完成）不再回缩 */
  stableHeight?: boolean;
  [key: string]: any;
}

const dialogClass = css({
  // 与面板同一套表面色：浅色白面、深色表面，不另起一套弹窗底色
  background: 'var(--background-color)',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  padding: '20px !important',
  /**
   * 弹窗整体不越过视口：EP 默认 `margin: 15vh auto 50px`，扣掉上下留白后剩下 `85dvh - 50px`。
   * 超出时由正文滚动，页头页脚始终留在弹窗内 —— 避免「整页滚动 + 正文滚动」两条滚动条，
   * 也避免 align-center 时变高的弹窗把头部顶出视口。
   */
  display: 'flex',
  flexDirection: 'column',
  maxHeight: 'calc(85dvh - 50px)',
  '.el-dialog__header': {
    flexShrink: '0',
    '.el-dialog__title': {
      fontSize: '18px',
      color: 'var(--foreground-color-emphasis)',
      fontWeight: 600,
    },
  },
  '.el-dialog__headerbtn': {
    top: '8px',
    '.el-dialog__close': {
      fontSize: '24px',
      color: 'var(--foreground-color-secondary)',
    },
    '&:hover .el-dialog__close': {
      color: 'var(--primary-color)',
    },
  },
  // body 让出剩余高度，内部正文容器才有确定的可收缩高度（minHeight 0 是 flex 收缩的前提）
  '.el-dialog__body': {
    flex: '1 1 auto',
    minHeight: '0',
    display: 'flex',
    flexDirection: 'column',
  },
  '.el-dialog__footer': {
    flexShrink: '0',
  },
});

const contentClass = css({
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 auto',
  minHeight: '0',
  overflow: 'hidden',
});

/**
 * 正文滚动区（仍用 EP 的 `ElScrollbar`，与项目其它滚动区视觉一致）。
 *
 * 两件事都要在这里处理：
 *
 * 1. **高度必须用 flex 传递，不能用 `height: 100%`。** EP 的 `.el-scrollbar` 和
 *    `.el-scrollbar__wrap` 默认都是 `height: 100%`，而弹窗是靠 `max-height`
 *    封顶的（高度仍是 auto）—— 百分比在这种链上解析不到确定高度，wrap 会停在
 *    `max-height`（60vh / 70vh），比被压缩后的 body 还高，多出来的部分被上层
 *    `overflow: hidden` 裁掉，于是「滚到底也看不到最后一段」。改成 root 做纵向 flex
 *    容器、wrap 用 `flex: 1 1 auto` + `min-height: 0` 跟随实际可用高度，收缩就正常了。
 * 2. **滚动条要留槽位。** EP 的 `.el-scrollbar__bar` 是绝对定位的浮层（距边 2px、
 *    宽/高 6px），给 `.el-scrollbar__view` 常驻预留 8px 右侧与 8px 底部，
 *    滚动条就不会压住内容，出现/消失也不会让内容跳（等价于 `scrollbar-gutter: stable`）。
 *    预留加在 view（内容层）而不是根节点：根部加内边距会在 `height: 100%` 下把容器撑高。
 *
 * ⚠️ 两条规则都必须是**直接子代**（`>`）：这里的 class 挂在正文滚动区自己的 `.el-scrollbar`
 *    根节点上。写成后代选择器会连带命中内容里嵌套的滚动区（如 ApiDialog 的左导航 / 右面板），
 *    把它们的 wrap 也改成 `height: auto` —— 那些滚动区靠 flex 拿到确定高度，wrap 一旦按内容撑开
 *    就被 `.el-scrollbar { overflow: hidden }` 裁掉，「内容超出却滚不动」。
 */
const scrollAreaClass = css({
  flex: '1 1 auto',
  minHeight: '0',
  display: 'flex',
  flexDirection: 'column',
  '& > .el-scrollbar__wrap': {
    flex: '1 1 auto',
    minHeight: '0',
    // 覆盖 EP 的 height: 100%（同上：max-height 链上解析不到确定高度）
    height: 'auto',
    // 滚到边界后不要把滚轮事件继续传给背后的页面
    overscrollBehavior: 'contain',
  },
  '& > .el-scrollbar__wrap > .el-scrollbar__view': {
    paddingRight: '8px',
    paddingBottom: '8px',
  },
});

const footerClass = css({
  borderTop: '1px solid var(--border-color-light)',
  paddingTop: '20px',
});

/**
 * 通用弹窗封装。
 * - modelValue 控制显隐（v-model）
 * - 其余属性（width / append-to-body / destroy-on-close 等）通过 attrs 透传给 el-dialog
 * - 支持 header / footer 具名插槽，footer 自动带顶部分隔线
 * - 正文默认包一层滚动容器；`scrollable={false}` 时交给内容自己滚动
 * - 正文溢出后高度即钉住（`stableHeight`，默认开）：切页签、数据到位都不会让弹框忽高忽低；
 *   从未溢出的短内容仍按内容撑开
 */
export const Dialog = defineComponent({
  name: 'Dialog',
  inheritAttrs: false,
  props: {
    modelValue: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      default: '',
    },
    autoHeight: {
      type: Boolean,
      default: false,
    },
    contentPadding: {
      type: String,
      default: '20px 0 14px 0',
    },
    contentHeight: {
      type: String,
      default: '520px',
    },
    scrollable: {
      type: Boolean,
      default: true,
    },
    stableHeight: {
      type: Boolean,
      default: true,
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit, attrs, slots }) {
    const { class: customClass, ...restAttrs } = attrs;

    /**
     * 稳定高度：正文一旦溢出（滚动条出现），就把当时可用的高度记下来，用固定高度钉住。
     *
     * 只靠 `max-height` 的话，弹框高度始终跟着内容走 —— 切页签（页面体检的概览 → 检查）、
     * 加载完成前后都会让整块弹框跳动。钉住之后内容再变矮也不会回缩；短内容（从来没溢出过）
     * 依旧按内容撑开，不会为了统一高度留一大片空白。
     */
    const scrollbarRef = ref<any>(null);
    const lockedHeight = ref<string | null>(null);
    let viewObserver: ResizeObserver | null = null;
    let observedView: HTMLElement | null = null;

    const resolveWrap = (): HTMLElement | null => {
      const instance = scrollbarRef.value;
      if (!instance) return null;
      // 组件 expose 里的 wrapRef 经 proxyRefs 透出，两种形态都兜住
      const exposed = instance.wrapRef;
      const wrap = (exposed?.value ?? exposed) as HTMLElement | undefined;
      if (wrap instanceof HTMLElement) return wrap;
      const root = instance.$el as HTMLElement | undefined;
      return (root?.querySelector('.el-scrollbar__wrap') as HTMLElement | null) ?? null;
    };

    const measure = () => {
      if (lockedHeight.value || !props.stableHeight || !props.scrollable) return;
      const wrap = resolveWrap();
      // 关闭状态下（display:none）高度是 0，量了会把高度钉成 0
      if (!wrap || wrap.clientHeight <= 0) return;
      // flex 布局取整可能差 1px，留 1px 容差
      if (wrap.scrollHeight - wrap.clientHeight > 1) {
        lockedHeight.value = `${wrap.clientHeight}px`;
      }
    };

    /** 监听内容层尺寸：切页签、异步数据到位都会改它的高度 */
    const observeView = () => {
      const view = resolveWrap()?.firstElementChild as HTMLElement | null | undefined;
      if (!view || view === observedView) return;
      viewObserver?.disconnect();
      observedView = view;
      viewObserver = new ResizeObserver(() => measure());
      viewObserver.observe(view);
    };

    onMounted(async () => {
      await nextTick();
      observeView();
      measure();
    });

    watch(
      () => props.modelValue,
      async (open) => {
        if (!open) return;
        await nextTick();
        observeView();
        if (lockedHeight.value) {
          // 沿用上次钉住的高度：内容仍然溢出就不动（避免重开时先闪一帧矮高度），
          // 只有内容确实变短了才允许回缩
          const wrap = resolveWrap();
          if (wrap && wrap.clientHeight > 0 && wrap.scrollHeight - wrap.clientHeight <= 1) {
            lockedHeight.value = null;
          }
          return;
        }
        measure();
      },
    );

    onBeforeUnmount(() => {
      viewObserver?.disconnect();
      viewObserver = null;
      observedView = null;
    });

    return () => (
      <ElDialog
        {...restAttrs}
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.title}
        class={[dialogClass, customClass]}
        closeOnClickModal={false}
        v-slots={{
          header: slots.header
            ? (slotProps: { close: () => void; titleId: string; titleClass: string }) => slots.header!({ ...slotProps })
            : undefined,
          footer: slots.footer ? () => <div class={footerClass}>{slots.footer!()}</div> : undefined,
        }}
      >
        {slots.default ? (
          <div class={contentClass} style={{ padding: props.contentPadding }}>
            {props.scrollable ? (
              <ElScrollbar
                ref={scrollbarRef}
                class={scrollAreaClass}
                height={lockedHeight.value ?? undefined}
                maxHeight={props.autoHeight ? props.contentHeight : '70vh'}
              >
                {slots.default()}
              </ElScrollbar>
            ) : (
              slots.default()
            )}
          </div>
        ) : null}
      </ElDialog>
    );
  },
}) as DefineComponent<DialogProps, {}, any, {}, {}, {}, {}, { 'update:modelValue': (value: boolean) => void }>;

export default Dialog;
