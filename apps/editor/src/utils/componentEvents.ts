import { configRegistry } from '@free-code/components';
import type { ComponentEntryType } from '@free-code/types';

export interface CapabilityEvent {
  value: string;
  name: string;
}

/**
 * 组件能力事件（右侧「事件」页签里可配置的事件列表）。
 *
 * 以内置 Schema 声明为准：元素条目上的 `events` 是**添加组件那一刻**的快照，
 * 组件后来新增的事件不会自动出现在存量页面上（如分页的「分页变化事件」）。
 * 自定义组件不在内置注册表里，退回条目快照。
 */
export function resolveCapabilityEvents(entry: ComponentEntryType | null | undefined): CapabilityEvent[] {
  const declared = (entry?.type ? (configRegistry as Record<string, any>)[entry.type]?.events : undefined) as
    CapabilityEvent[] | undefined;
  if (Array.isArray(declared) && declared.length) return declared;
  return Array.isArray(entry?.events) ? (entry.events as CapabilityEvent[]) : [];
}
