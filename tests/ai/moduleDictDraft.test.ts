import { describe, expect, it } from 'vitest';
import {
  buildModuleDictContext,
  formatModuleDictPreview,
  normalizeModuleDictDraft,
  parseModuleDictDraft,
} from '../../packages/ai/src/drafts/moduleDictDraft';

describe('normalizeModuleDictDraft', () => {
  it('rebuilds items, renumbers sort and drops invalid rows', () => {
    const parsed = normalizeModuleDictDraft({
      dictType: 'device_status',
      dictTypeName: '设备状态',
      remark: '设备在线情况',
      items: [
        { code: 'online', label: '在线' },
        { code: 'online', label: '重复' },
        { value: 'offline', name: '离线' },
        { code: '', label: '缺编码' },
        'not-a-record',
      ],
    });

    expect(parsed.value).toEqual({
      dictType: 'device_status',
      dictTypeName: '设备状态',
      remark: '设备在线情况',
      items: [
        { code: 'online', label: '在线', sort: 1 },
        { code: 'offline', label: '离线', sort: 2 },
      ],
      explanation: '',
    });
    expect(parsed.warnings?.join('；')).toContain('3 条条目');
  });

  it('accepts { dicts: [...] } and bare arrays, taking the first item', () => {
    const fromList = normalizeModuleDictDraft({
      dicts: [
        { dictType: 'priority', dictTypeName: '优先级', items: [{ code: 'low', label: '低' }] },
        { dictType: 'other', dictTypeName: '其它', items: [{ code: 'x', label: 'X' }] },
      ],
    });
    expect((fromList.value as any).dictType).toBe('priority');

    const fromArray = normalizeModuleDictDraft([{ dictType: 'yes_no', dictTypeName: '是否', items: [] }]);
    expect((fromArray.value as any).dictType).toBe('yes_no');
  });

  it('warns when the model gives no usable items', () => {
    const parsed = normalizeModuleDictDraft({ dictType: 'empty_dict', dictTypeName: '空字典', items: [] });
    expect((parsed.value as any).items).toEqual([]);
    expect(parsed.warnings?.join('；')).toContain('手动补充');
  });

  it('rejects existing types, invalid types and missing types', () => {
    const duplicate = normalizeModuleDictDraft({ dictType: 'device_status', items: [] }, ['device_status']);
    expect(duplicate.error).toContain('已存在');

    expect(normalizeModuleDictDraft({ dictType: '123', items: [] }).error).toContain('不合法');
    expect(normalizeModuleDictDraft({ dictTypeName: '设备状态', items: [] }).error).toContain('字典类型编码');
    expect(normalizeModuleDictDraft('不是 JSON').error).toContain('JSON');
  });

  it('sanitizes the type and warns when it changes', () => {
    const parsed = normalizeModuleDictDraft({ dictType: 'Device Status', items: [] });
    expect((parsed.value as any).dictType).toBe('device_status');
    expect(parsed.warnings?.join('；')).toContain('已整理为 device_status');
  });
});

describe('parseModuleDictDraft', () => {
  it('prefers structured schema over text', () => {
    const parsed = parseModuleDictDraft({
      content: '{"dictType":"from_text"}',
      result: { schema: { dictType: 'from_schema', items: [] }, content: '{"dictType":"from_text"}' },
    } as any);
    expect((parsed.value as any).dictType).toBe('from_schema');
  });

  it('extracts JSON from a fenced block and carries the stream explanation', () => {
    const parsed = parseModuleDictDraft({
      content: '```json\n{"dictType":"priority","dictTypeName":"优先级","items":[{"code":"low","label":"低"}]}\n```',
      result: { explanation: '补充优先级字典' },
    } as any);
    expect((parsed.value as any).dictType).toBe('priority');
    expect((parsed.value as any).explanation).toBe('补充优先级字典');
  });

  it('returns a readable error when no JSON exists', () => {
    const parsed = parseModuleDictDraft({ content: '不是 JSON', result: {} } as any);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildModuleDictContext', () => {
  it('caps existing dicts and carries modules / current draft', () => {
    const context = buildModuleDictContext({
      existing: Array.from({ length: 50 }, (_, index) => ({
        dictType: `dict_${index}`,
        dictTypeName: `字典 ${index}`,
      })),
      modules: [{ name: '设备管理' }],
      current: {
        dictType: 'device_status',
        dictTypeName: '设备状态',
        remark: '',
        items: [{ code: 'online', label: '在线' }],
        explanation: '',
      },
    });

    expect((context.existingDicts as unknown[]).length).toBe(40);
    expect(context.modules).toEqual([{ name: '设备管理' }]);
    expect((context.currentDict as any).items).toEqual([{ code: 'online', label: '在线' }]);
    expect(context.dictSchema).toBeTruthy();
  });
});

describe('formatModuleDictPreview', () => {
  it('prints the dict header and items', () => {
    const text = formatModuleDictPreview({
      dictType: 'device_status',
      dictTypeName: '设备状态',
      remark: '设备在线情况',
      items: [
        { code: 'online', label: '在线' },
        { code: 'offline', label: '离线' },
      ],
      explanation: '',
    });

    expect(text).toContain('类型：device_status');
    expect(text).toContain('条目（2）：');
    expect(text).toContain('online  在线');
    expect(formatModuleDictPreview(null)).toBe('没有可应用的字典');
  });
});
