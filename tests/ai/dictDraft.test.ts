import { describe, expect, it } from 'vitest';
import type { PageDictRef } from '../../packages/types/src/index';
import {
  buildDictContext,
  formatDictPreview,
  normalizeDictDraft,
  parseDictDraft,
} from '../../packages/ai/src/drafts/dictDraft';

const EXISTING: PageDictRef[] = [
  { dictType: 'device_status', dictTypeName: '设备状态', items: [{ code: 'online', label: '在线' }] },
];

describe('normalizeDictDraft', () => {
  it('keeps new dictionaries, dedupes codes and skips existing types', () => {
    const parsed = normalizeDictDraft(
      {
        dicts: [
          { dictType: 'device_status', dictTypeName: '设备状态', items: [{ code: 'offline', label: '离线' }] },
          {
            dictType: 'priority',
            dictTypeName: '优先级',
            description: '工单优先级',
            items: [
              { code: 'low', label: '低' },
              { code: 'low', label: '重复' },
              { code: '', label: '缺编码' },
              { value: 'high', name: '高' },
            ],
          },
        ],
      },
      EXISTING,
    );

    const items = (parsed.value as any).items;
    expect(items).toHaveLength(1);
    expect(items[0].dict).toEqual({
      dictType: 'priority',
      dictTypeName: '优先级',
      description: '工单优先级',
      items: [
        { code: 'low', label: '低', sort: 1 },
        { code: 'high', label: '高', sort: 2 },
      ],
    });
    expect(parsed.warnings?.join('；')).toContain('1 个字典');
    expect(parsed.warnings?.join('；')).toContain('2 条条目');
  });

  it('accepts a single dictionary object', () => {
    const parsed = normalizeDictDraft(
      { dictType: 'yes_no', dictTypeName: '是否', items: [{ code: '1', label: '是' }] },
      [],
    );
    expect((parsed.value as any).items[0].dict.dictType).toBe('yes_no');
  });

  it('rejects invalid codes, missing names and empty dictionaries', () => {
    const parsed = normalizeDictDraft(
      {
        dicts: [
          { dictType: '9bad', dictTypeName: '坏编码', items: [{ code: 'a', label: 'A' }] },
          { dictType: 'has space', dictTypeName: '带空格', items: [{ code: 'a', label: 'A' }] },
          { dictType: 'no_name', items: [{ code: 'a', label: 'A' }] },
          { dictType: 'no_items', dictTypeName: '空条目' },
        ],
      },
      [],
    );
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('可新增的字典');
    expect(parsed.warnings?.[0]).toContain('4 个字典');
    expect(normalizeDictDraft('text', []).error).toContain('JSON');
  });

  it('caps dictionaries and entries', () => {
    const dicts = Array.from({ length: 15 }, (_, index) => ({
      dictType: `dict_${index}`,
      dictTypeName: `字典 ${index}`,
      items: Array.from({ length: 250 }, (_, itemIndex) => ({ code: `c${itemIndex}`, label: `项 ${itemIndex}` })),
    }));
    const parsed = normalizeDictDraft({ dicts }, []);
    const items = (parsed.value as any).items;
    expect(items).toHaveLength(10);
    expect(items[0].dict.items).toHaveLength(200);
  });
});

describe('parseDictDraft', () => {
  it('prefers the structured schema', () => {
    const parsed = parseDictDraft(
      {
        content: '{"dicts":[{"dictType":"from_text","dictTypeName":"文本","items":[{"code":"a","label":"A"}]}]}',
        result: {
          schema: { dicts: [{ dictType: 'from_schema', dictTypeName: '结构', items: [{ code: 'b', label: 'B' }] }] },
        },
      } as any,
      [],
    );
    expect((parsed.value as any).items[0].dict.dictType).toBe('from_schema');
  });

  it('extracts a fenced array', () => {
    const parsed = parseDictDraft(
      {
        content: '```json\n[{"dictType":"level","dictTypeName":"级别","items":[{"code":"h","label":"高"}]}]\n```',
        result: {},
      } as any,
      [],
    );
    expect((parsed.value as any).items[0].dict.dictType).toBe('level');
  });

  it('does not fabricate dictionaries from plain text', () => {
    const parsed = parseDictDraft({ content: '需要设备状态字典', result: {} } as any, []);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('formatDictPreview', () => {
  it('lists each dictionary with its entries', () => {
    const preview = formatDictPreview({
      explanation: '补充字典',
      items: [
        {
          dict: {
            dictType: 'priority',
            dictTypeName: '优先级',
            items: [
              { code: 'low', label: '低' },
              { code: 'high', label: '高' },
            ],
          },
          summary: '',
        },
      ],
    });
    expect(preview).toBe('补充字典\n\n1. 优先级（priority）· 2 项\n   low  低\n   high  高');
    expect(formatDictPreview(null)).toBe('没有可新增的字典');
  });
});

describe('buildDictContext', () => {
  it('projects existing dictionaries and fields', () => {
    const context = buildDictContext({
      pageName: '设备列表',
      dicts: EXISTING,
      fields: [{ elementId: 'el_1', elementType: 'Select', elementName: '状态', field: 'status', label: '状态' }],
    });

    expect(context.pageName).toBe('设备列表');
    expect((context.existingDicts as any[])[0]).toEqual({
      dictType: 'device_status',
      dictTypeName: '设备状态',
      itemCount: 1,
    });
    expect((context.fields as any[])[0]).toEqual({
      field: 'status',
      label: '状态',
      elementType: 'Select',
      elementName: '状态',
    });
    expect(context.dictSchema).toBeTruthy();
  });
});
