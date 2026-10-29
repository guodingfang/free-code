import { describe, expect, it } from 'vitest';
import type { ComponentEntryType } from '../../packages/types/src/index';
import {
  applyCopyValue,
  canApplyCopyValue,
  readCopyValue,
  type CopyValueChange,
} from '../../packages/store/src/modules/editor/copyValues';

function entry(props: Record<string, unknown>, id = 'el'): ComponentEntryType {
  return { id, type: 'Input', name: '输入框', config: { props } } as unknown as ComponentEntryType;
}

function change(overrides: Partial<CopyValueChange>): CopyValueChange {
  return { id: 'el', prop: 'text', value: '新文案', ...overrides };
}

describe('canApplyCopyValue', () => {
  it('accepts top-level, two-level and column title fields', () => {
    const props = {
      text: '标题',
      formItem: { label: '输入框' },
      formWrap: { placeholder: '请输入' },
      columns: [{ field: 'name', title: '名称' }],
    };
    expect(canApplyCopyValue(entry(props), change({ prop: 'text' }))).toBe(true);
    expect(canApplyCopyValue(entry(props), change({ prop: 'formItem', key: 'label' }))).toBe(true);
    expect(canApplyCopyValue(entry(props), change({ prop: 'formWrap', key: 'placeholder' }))).toBe(true);
    expect(canApplyCopyValue(entry(props), change({ prop: 'columns', index: 0 }))).toBe(true);
  });

  it('refuses unknown, non-string and unsafe targets', () => {
    const props = {
      size: '',
      count: 3,
      formItem: 'not-an-object',
      columns: [{ field: 'name', title: 1 }],
    };
    expect(canApplyCopyValue(entry(props), change({ prop: 'missing' }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: 'count' }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: 'formItem', key: 'label' }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: 'columns', index: 0 }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: 'columns', index: 3 }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: '__proto__' }))).toBe(false);
    expect(canApplyCopyValue(entry(props), change({ prop: 'formItem', key: 'constructor' }))).toBe(false);
    expect(canApplyCopyValue(undefined, change({}))).toBe(false);
  });
});

describe('applyCopyValue', () => {
  it('writes the target string and leaves everything else alone', () => {
    const props = {
      text: '标题',
      formItem: { label: '输入框' },
      columns: [{ field: 'name', title: '名称' }],
    };
    const target = entry(props);
    expect(applyCopyValue(target, change({ prop: 'text', value: '设备列表' }))).toBe(true);
    expect(applyCopyValue(target, change({ prop: 'formItem', key: 'label', value: '设备名称' }))).toBe(true);
    expect(applyCopyValue(target, change({ prop: 'columns', index: 0, value: '设备' }))).toBe(true);

    expect(props.text).toBe('设备列表');
    expect(props.formItem.label).toBe('设备名称');
    expect(props.columns[0].title).toBe('设备');
    expect(props.columns[0].field).toBe('name');
  });

  it('does not create props that were absent', () => {
    const props: Record<string, unknown> = {};
    expect(applyCopyValue(entry(props), change({ prop: 'added' }))).toBe(false);
    expect('added' in props).toBe(false);
  });
});

describe('readCopyValue', () => {
  it('returns the current string or null', () => {
    const props = { text: '标题', formWrap: { placeholder: '请输入' } };
    expect(readCopyValue(entry(props), change({ prop: 'text' }))).toBe('标题');
    expect(readCopyValue(entry(props), change({ prop: 'formWrap', key: 'placeholder' }))).toBe('请输入');
    expect(readCopyValue(entry(props), change({ prop: 'missing' }))).toBeNull();
  });
});
