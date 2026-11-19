/**
 * Agent 面板的 Tailwind 类名：编辑器自绘界面统一走 utilities，
 * 条件状态用 cn 三选一（不叠两个同属性类），按钮用 EP Button / IconButton 避免重复造轮子。
 */

import type { AgentRunStatus } from '@free-code/ai/agent';
import { cn } from '@/utils/cn';

export const hintClass = 'text-[11.5px] leading-4 text-foreground-secondary';

export const metaClass = 'text-[11px] leading-4 text-foreground-disabled';

const buttonBase =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 border-0 rounded-[10px] bg-primary font-[inherit] text-[13px] font-medium whitespace-nowrap text-primary-foreground cursor-pointer transition-[background-color,box-shadow,transform] duration-150 shadow-token-sm hover:bg-primary-hover hover:shadow-token-md active:translate-y-px disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-y-0';

export const primaryButtonClass = buttonBase;

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 h-6.5 px-2 border border-border-light rounded-lg bg-background font-[inherit] text-[11px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:border-border-strong hover:text-foreground disabled:opacity-45 disabled:cursor-not-allowed';

/** 折叠行（页面结构 / 原始结果）：图标 + 文案的整体可点区域，hover 才出现底色 */
export const toggleClass =
  'inline-flex items-center gap-1 self-start -ml-1 border-0 rounded-lg bg-transparent px-1.5 py-1 font-[inherit] text-[11.5px] text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis';

const statusBadgeBase =
  'inline-flex items-center gap-1 h-[22px] px-2 rounded-full text-[11px] font-medium leading-[22px] whitespace-nowrap';

const STATUS_BADGE_COLOR: Record<AgentRunStatus, string> = {
  running: 'bg-primary/10 text-primary',
  succeeded: 'bg-success/10 text-success',
  failed: 'bg-danger/10 text-danger',
  cancelled: 'bg-background-subtle text-foreground-secondary',
};

const STATUS_DOT_COLOR: Record<AgentRunStatus, string> = {
  running: 'bg-primary',
  succeeded: 'bg-success',
  failed: 'bg-danger',
  cancelled: 'bg-foreground-disabled',
};

export function statusBadgeClass(status: AgentRunStatus): string {
  return cn(statusBadgeBase, STATUS_BADGE_COLOR[status] ?? STATUS_BADGE_COLOR.cancelled);
}

export function statusDotClass(status: AgentRunStatus): string {
  return cn('w-1.5 h-1.5 rounded-full shrink-0', STATUS_DOT_COLOR[status] ?? STATUS_DOT_COLOR.cancelled);
}

export function conversationTitleClass(active: boolean): string {
  return cn('min-w-0 flex-1 truncate text-[12.5px] leading-5', active ? 'font-medium text-primary' : 'text-foreground');
}
