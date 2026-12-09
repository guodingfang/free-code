import { defineComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { DefineComponent } from 'vue';
import { ElDialog, ElScrollbar } from 'element-plus';
import { css, injectGlobal } from '@emotion/css';

/** 自有 props；其余属性（width / append-to-body 等）透传给 el-dialog */
interface DialogProps {
  modelValue?: boolean;
  title?: string;
  autoHeight?: boolean;
  contentPadding?: string;
  contentHeight?: string;
  /** 内容自管滚动（聊天区 / JsonViewer）时传 false */
  scrollable?: boolean;
  /** 正文溢出后钉住高度，内容变矮（切页签 / 加载完成）不再回缩 */
  stableHeight?: boolean;
  /** 水平垂直居中（默认开）；传 false 退回 EP 默认的顶部对齐 */
  alignCenter?: boolean;
  [key: string]: any;
}

/** 挂到遮罩层（.el-overlay）上的类名，用来只给本组件的弹窗补居中 */
const CENTER_OVERLAY_CLASS = 'free-code-dialog-center';

// EP 的 align-center 只给 .el-dialog 加 margin: auto，但父级 .el-overlay-dialog 是块级元素，
// 纵向 auto margin 会被算成 0；这里把父级改成 flex，超出视口时 auto margin 归零、正文滚动。
injectGlobal({
  [`.${CENTER_OVERLAY_CLASS} .el-overlay-dialog`]: {
    display: 'flex',
  },
});

const dialogClass = css({
  background: 'var(--background-color)',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  padding: '20px !important',
  // 弹窗不越过视口：EP 默认 margin 扣掉后只剩 calc(85dvh - 50px)，超出由正文滚动，
  // 避免「整页 + 正文」双滚动条，也避免 align-center 时头部被顶出视口。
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
  // body 让出剩余高度，正文容器才有可收缩高度（minHeight 0 是 flex 收缩前提）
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

// 高度必须靠 flex 传递：max-height 链上百分比解析不到确定高度，wrap 会卡在 max-height 被裁掉。
// ⚠️ 两条规则必须是直接子代（`>`），否则会命中内容里嵌套的滚动区使其滚不动。
const scrollAreaClass = css({
  flex: '1 1 auto',
  minHeight: '0',
  display: 'flex',
  flexDirection: 'column',
  '& > .el-scrollbar__wrap': {
    flex: '1 1 auto',
    minHeight: '0',
    // 覆盖 EP 的 height: 100%（max-height 链上解析不到确定高度）
    height: 'auto',
    overscrollBehavior: 'contain',
  },
  '& > .el-scrollbar__wrap > .el-scrollbar__view': {
    paddingRight: '12px',
    paddingBottom: '8px',
  },
});

const footerClass = css({
  borderTop: '1px solid var(--border-color-light)',
  paddingTop: '20px',
});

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
    alignCenter: {
      type: Boolean,
      default: true,
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit, attrs, slots }) {
    const { class: customClass, modalClass: customModalClass, ...restAttrs } = attrs;

    // 稳定高度：正文一旦溢出就钉住当时可用高度，防止切页签/加载完成时弹框跳动；
    // 从未溢出过的短内容仍按内容撑开。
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

    /** 高度是否被 max-height 顶住：此时尺寸由约束而非内容决定，固定它才不会随内容回缩 */
    const isClampedByMaxHeight = (element: HTMLElement | null): boolean => {
      if (!element) return false;
      const maxHeight = Number.parseFloat(getComputedStyle(element).maxHeight);
      if (!Number.isFinite(maxHeight)) return false;
      return element.getBoundingClientRect().height >= maxHeight - 1;
    };

    const measure = () => {
      if (lockedHeight.value || !props.stableHeight || !props.scrollable) return;
      const wrap = resolveWrap();
      // 关闭状态下（display:none）高度是 0，量了会把高度钉成 0
      if (!wrap || wrap.clientHeight <= 0) return;
      if (wrap.scrollHeight - wrap.clientHeight <= 1) return;
      // 异步内容加载前的空占位也会「溢出」（只有几像素高），此时钉住会让正文被永久压扁；
      // 高度还在随内容增长时不锁，等弹窗或滚动区真的顶到 max-height 再固定。
      const dialog = wrap.closest('.el-dialog') as HTMLElement | null;
      if (!isClampedByMaxHeight(wrap) && !isClampedByMaxHeight(dialog)) return;
      lockedHeight.value = `${wrap.clientHeight}px`;
    };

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
        alignCenter={props.alignCenter}
        // modalClass 的类型是 String：多个类名拼成一个字符串，传数组 Vue 会报类型校验警告
        modalClass={[props.alignCenter ? CENTER_OVERLAY_CLASS : '', customModalClass].filter(Boolean).join(' ')}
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
  // DefineComponent 的占位泛型只能用 {}，这里是有意为之
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
}) as DefineComponent<DialogProps, {}, any, {}, {}, {}, {}, { 'update:modelValue': (value: boolean) => void }>;

export default Dialog;
