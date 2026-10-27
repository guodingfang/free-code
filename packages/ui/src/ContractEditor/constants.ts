import type { ContractField, ContractParam } from '@free-code/types';

export const FIELD_TYPES: ContractField['type'][] = ['string', 'number', 'integer', 'boolean', 'object', 'array'];

export const PARAM_INS: ContractParam['in'][] = ['query', 'path', 'header'];

export const PARAM_TYPES: ContractParam['type'][] = ['string', 'number', 'integer', 'boolean'];

export const ORIGIN_META: Record<string, { label: string; color: string; bg: string }> = {
  consumed: {
    label: '消费',
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  },
  sample: { label: '样例', color: 'var(--foreground-color-secondary)', bg: 'var(--background-color-subtle)' },
  manual: {
    label: '手工',
    color: 'var(--warning-color)',
    bg: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
  },
  stale: { label: '失效', color: 'var(--foreground-color-disabled)', bg: 'var(--background-color-subtle)' },
  query: {
    label: 'query',
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  },
  path: {
    label: 'path',
    color: 'var(--success-color)',
    bg: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
  },
  header: { label: 'header', color: 'var(--foreground-color-secondary)', bg: 'var(--background-color-subtle)' },
};
