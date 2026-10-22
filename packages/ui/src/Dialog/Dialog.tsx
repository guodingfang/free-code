import { defineComponent } from 'vue';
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
  [key: string]: any;
}

const dialogClass = css({
  // 与面板同一套表面色：浅色白面、深色表面，不另起一套弹窗底色
  background: 'var(--background-color)',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  padding: '20px !important',
  '.el-dialog__header': {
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
});

const contentClass = css({
  overflow: 'hidden',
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
  },
  emits: ['update:modelValue'],
  setup(props, { emit, attrs, slots }) {
    const { class: customClass, ...restAttrs } = attrs;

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
            <ElScrollbar max-height={props.autoHeight ? props.contentHeight : '70vh'} style={{ paddingRight: '10px' }}>
              {slots.default()}
            </ElScrollbar>
          </div>
        ) : null}
      </ElDialog>
    );
  },
}) as DefineComponent<DialogProps, {}, any, {}, {}, {}, {}, { 'update:modelValue': (value: boolean) => void }>;

export default Dialog;
