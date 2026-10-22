import { defineComponent, h, type Component } from 'vue';
import { ElPopconfirm, ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { LayoutGrid, Lock, Maximize2, Redo2, RefreshCw, Save, Undo2 } from '@free-code/icons';

const bar = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '9px 14px',
  flex: '0 0 auto',
  borderBottom: '1px solid var(--border-color-light)',
  background: 'var(--background-color-white)',
});
const spacer = css({ flex: '1' });

/** 分段控件：图标按钮紧凑成组，比一排独立小按钮更整 */
const group = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '2px',
  borderRadius: '8px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
});

const iconButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '28px',
  height: '26px',
  padding: 0,
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s, box-shadow .15s',
  '&:hover:not(:disabled)': {
    background: 'var(--background-color-white)',
    color: 'var(--foreground-color-emphasis)',
    boxShadow: 'var(--shadow-sm)',
  },
  '&:active:not(:disabled)': { background: 'var(--background-color-active)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
  '&:disabled': { opacity: 0.4, cursor: 'not-allowed' },
});

/** 带文字次级按钮（重新生成） */
const textButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '30px',
  padding: '0 10px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '7px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  fontSize: '12px',
  color: 'var(--foreground-color)',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)', borderColor: 'var(--border-color-strong)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '1px' },
});

const saveButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '30px',
  padding: '0 14px',
  border: 'none',
  borderRadius: '7px',
  background: 'var(--primary-color)',
  fontFamily: 'inherit',
  fontSize: '12.5px',
  fontWeight: 600,
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  transition: 'background-color .15s, box-shadow .15s',
  '&:hover': { background: 'var(--primary-color-hover)' },
  '&:active': { background: 'var(--primary-color-active)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px' },
});

/** 统计 / 只读标记：胶囊形，弱于操作按钮但可读 */
const pill = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '5px',
  height: '24px',
  padding: '0 10px',
  borderRadius: '9999px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
  fontSize: '11.5px',
  lineHeight: 1,
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
});
const readonlyPill = css({
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 12%, transparent)',
  borderColor: 'color-mix(in srgb, var(--warning-color) 35%, transparent)',
});

export default defineComponent({
  name: 'FlowToolbar',
  props: {
    canUndo: { type: Boolean, default: false },
    canRedo: { type: Boolean, default: false },
    nodeCount: { type: Number, default: 0 },
    edgeCount: { type: Number, default: 0 },
    mode: { type: String, default: '' },
    readonly: { type: Boolean, default: false },
    regenerable: { type: Boolean, default: false },
  },
  emits: ['undo', 'redo', 'fitView', 'save', 'close', 'autoLayout', 'regenerate'],
  setup(props, { emit }) {
    const renderIconButton = (options: { icon: Component; label: string; disabled?: boolean; onClick: () => void }) => {
      const { icon: IconComponent, label, disabled = false, onClick } = options;
      return (
        <ElTooltip content={label} placement="bottom" showAfter={200}>
          <button type="button" class={iconButton} aria-label={label} disabled={disabled} onClick={onClick}>
            {h(IconComponent, { size: 15, strokeWidth: 1.9 })}
          </button>
        </ElTooltip>
      );
    };

    const renderRegenerateButton = (onClick: () => void) => (
      <button type="button" class={textButton} onClick={onClick}>
        <RefreshCw size={13} strokeWidth={1.9} />
        重新生成
      </button>
    );

    const renderRegenerate = () => {
      // 可编辑模式下重建会丢弃未保存的改动 → 先确认；只读总览重建无副作用，直接执行
      if (props.readonly) return renderRegenerateButton(() => emit('regenerate'));
      return (
        <ElPopconfirm
          title="按当前页面数据重新生成会丢弃未保存的修改，确定继续？"
          confirmButtonText="重新生成"
          cancelButtonText="取消"
          width={240}
          onConfirm={() => emit('regenerate')}
        >
          {{
            reference: () => renderRegenerateButton(() => undefined),
          }}
        </ElPopconfirm>
      );
    };

    return () => (
      <div class={bar}>
        {!props.readonly ? (
          <div class={group}>
            {renderIconButton({
              icon: Undo2,
              label: '撤销 (Ctrl+Z)',
              disabled: !props.canUndo,
              onClick: () => emit('undo'),
            })}
            {renderIconButton({
              icon: Redo2,
              label: '重做 (Ctrl+Shift+Z)',
              disabled: !props.canRedo,
              onClick: () => emit('redo'),
            })}
          </div>
        ) : null}

        <div class={group}>
          {renderIconButton({ icon: Maximize2, label: '适应画布', onClick: () => emit('fitView') })}
          {!props.readonly
            ? renderIconButton({ icon: LayoutGrid, label: '自动布局', onClick: () => emit('autoLayout') })
            : null}
        </div>

        {props.readonly ? (
          <span class={[pill, readonlyPill].join(' ')}>
            <Lock size={11} strokeWidth={2} />
            只读预览
          </span>
        ) : null}

        <div class={spacer} />

        <span class={pill}>
          {props.nodeCount} 节点 · {props.edgeCount} 连线
        </span>

        {props.regenerable ? renderRegenerate() : null}

        {!props.readonly ? (
          <button type="button" class={saveButton} onClick={() => emit('save')}>
            <Save size={13} strokeWidth={2} />
            保存
          </button>
        ) : null}
        {/* <ElButton size="small" onClick={() => emit('close')}>
          关闭
        </ElButton> */}
      </div>
    );
  },
});
