import { cn } from '@/utils/cn';

const baseClass =
  'flex flex-1 w-full box-border justify-center items-center rounded-xl border-2 border-dashed bg-repeat transition-all duration-[250ms] ease-[ease] select-none';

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
  /** 悬停且带拖拽物 → 提示文案放大加粗 */
  const highlighted = props.isOver && props.dragName;
  const stripeColor = forbidden ? 'var(--el-color-danger)' : 'var(--border-color)';

  const toneClass = forbidden
    ? 'text-[var(--el-color-danger)]'
    : props.isOver
      ? 'text-primary'
      : props.dragName
        ? 'text-foreground'
        : 'text-[var(--foreground-color-subtle)]';

  const stateClass = forbidden
    ? 'border-[var(--el-color-danger)] bg-[color-mix(in_srgb,var(--el-color-danger)_8%,transparent)] cursor-not-allowed'
    : props.isOver
      ? 'border-primary bg-[color-mix(in_srgb,var(--primary-color)_8%,transparent)] scale-[1.02] shadow-[0_0_20px_color-mix(in_srgb,var(--primary-color)_15%,transparent)] cursor-default'
      : 'border-border cursor-default';

  return (
    <div
      class={cn(
        baseClass,
        highlighted ? 'text-[15px] font-semibold' : 'text-[14px] font-medium',
        toneClass,
        stateClass,
      )}
      style={{
        minHeight: props.minHeight || '100%',
        // 斜纹底：颜色随禁止态切换，只能内联（Tailwind 任意值里塞两层 color-mix 可读性太差）
        backgroundImage: `repeating-linear-gradient(-45deg, transparent, transparent 10px, color-mix(in srgb, ${stripeColor} 15%, transparent) 10px, color-mix(in srgb, ${stripeColor} 15%, transparent) 12px)`,
      }}
    >
      <span class="text-center px-4 leading-[1.6]">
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
