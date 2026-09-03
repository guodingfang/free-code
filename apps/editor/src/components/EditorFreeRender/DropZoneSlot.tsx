import { css } from '@emotion/css';

export default (props: {
  placeholder?: string;
  dragName?: string;
  isOver?: boolean;
  canDrop?: boolean;
  parentLabel?: string;
  minHeight?: string;
}) => {
  /** canDrop=false 且正在悬停 → 禁止状态 */
  const forbidden = props.isOver && props.canDrop === false;

  return (
    <div
      class={css({
        display: 'flex',
        flex: 1,
        width: '100%',
        boxSizing: 'border-box',
        minHeight: props.minHeight || '100%',
        justifyContent: 'center',
        alignItems: 'center',
        fontSize: props.isOver && props.dragName ? '15px' : '14px',
        fontWeight: props.isOver && props.dragName ? 600 : 500,
        color: forbidden
          ? 'var(--el-color-danger)'
          : props.isOver
            ? 'var(--primary-color)'
            : props.dragName
              ? 'var(--foreground-color)'
              : 'var(--foreground-color-subtle)',
        border: `2px dashed ${forbidden ? 'var(--el-color-danger)' : 'var(--border-color)'}`,
        borderRadius: '12px',
        backgroundImage: `repeating-linear-gradient(
          -45deg,
          transparent,
          transparent 10px,
          color-mix(in srgb, ${forbidden ? 'var(--el-color-danger)' : 'var(--border-color)'} 15%, transparent) 10px,
          color-mix(in srgb, ${forbidden ? 'var(--el-color-danger)' : 'var(--border-color)'} 15%, transparent) 12px
        )`,
        transition: 'all 0.25s ease',
        cursor: forbidden ? 'not-allowed' : 'default',
        userSelect: 'none',
        ...(props.isOver &&
          !forbidden && {
            borderColor: 'var(--primary-color)',
            backgroundColor: 'color-mix(in srgb, var(--primary-color) 8%, transparent)',
            transform: 'scale(1.02)',
            boxShadow: '0 0 20px color-mix(in srgb, var(--primary-color) 15%, transparent)',
          }),
        ...(forbidden && {
          borderColor: 'var(--el-color-danger)',
          backgroundColor: 'color-mix(in srgb, var(--el-color-danger) 8%, transparent)',
        }),
      })}
    >
      <span style={{ textAlign: 'center', padding: '0 16px', lineHeight: 1.6 }}>
        {forbidden
          ? `🚫 ${props.dragName} 不允许放入 ${props.parentLabel || '此处'}`
          : props.isOver && props.dragName
            ? `✨ 放入 ${props.dragName} 到 ${props.parentLabel || '此处'} 中`
            : props.dragName
              ? `拖入${props.dragName}组件到${props.parentLabel || '此处'}中`
              : props.placeholder || '拖入到此处'}
      </span>
    </div>
  );
};
