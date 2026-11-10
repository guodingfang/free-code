import { configRegistry } from '@free-code/components/core';
import type { ComponentEntryType } from '@free-code/types';

export interface CapabilityEvent {
  value: string;
  name: string;
}

/**
 * 能力事件以 Schema 为准；元素条目上的 `events` 是添加时快照，只有自定义组件才回退快照。
 */
export function resolveCapabilityEvents(entry: ComponentEntryType | null | undefined): CapabilityEvent[] {
  const declared = (entry?.type ? (configRegistry as Record<string, any>)[entry.type]?.events : undefined) as
    CapabilityEvent[] | undefined;
  if (Array.isArray(declared) && declared.length) return declared;
  return Array.isArray(entry?.events) ? (entry.events as CapabilityEvent[]) : [];
}
