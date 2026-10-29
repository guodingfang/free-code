import type { ComponentEntryType, CopyValueChange } from '@free-code/types';

export type { CopyValueChange };

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

interface TextTarget {
  get: () => string;
  set: (value: string) => void;
}

function textTarget(entry: ComponentEntryType | undefined, change: CopyValueChange): TextTarget | null {
  if (!entry || UNSAFE_KEYS.has(change.prop)) return null;
  const props = entry.config?.props as Record<string, unknown> | undefined;
  if (!props || typeof props !== 'object') return null;

  if (change.index !== undefined) {
    const row = Array.isArray(props[change.prop])
      ? (props[change.prop] as Record<string, unknown>[])[change.index]
      : null;
    const key = change.key || 'title';
    if (!row || typeof row !== 'object' || UNSAFE_KEYS.has(key) || typeof row[key] !== 'string') return null;
    return {
      get: () => row[key] as string,
      set: (value) => {
        row[key] = value;
      },
    };
  }

  if (change.key !== undefined) {
    const container = props[change.prop];
    if (!container || typeof container !== 'object' || Array.isArray(container)) return null;
    if (UNSAFE_KEYS.has(change.key) || typeof (container as Record<string, unknown>)[change.key] !== 'string') {
      return null;
    }
    return {
      get: () => (container as Record<string, string>)[change.key as string],
      set: (value) => {
        (container as Record<string, string>)[change.key as string] = value;
      },
    };
  }

  if (typeof props[change.prop] !== 'string') return null;
  return {
    get: () => props[change.prop] as string,
    set: (value) => {
      props[change.prop] = value;
    },
  };
}

export function canApplyCopyValue(entry: ComponentEntryType | undefined, change: CopyValueChange): boolean {
  return Boolean(textTarget(entry, change));
}

export function readCopyValue(entry: ComponentEntryType | undefined, change: CopyValueChange): string | null {
  return textTarget(entry, change)?.get() ?? null;
}

/** 只写已存在的字符串字段，避免模型输出凭空造出 props */
export function applyCopyValue(entry: ComponentEntryType | undefined, change: CopyValueChange): boolean {
  const target = textTarget(entry, change);
  if (!target) return false;
  target.set(change.value);
  return true;
}
