import { describe, expect, it } from 'vitest';
import {
  buildModuleVariableContext,
  formatModuleVariablePreview,
  normalizeModuleVariableDraft,
  parseModuleVariableDraft,
} from '../../packages/ai/src/drafts/moduleVariableDraft';

describe('normalizeModuleVariableDraft', () => {
  it('rebuilds the value by type and keeps the display name', () => {
    const parsed = normalizeModuleVariableDraft({
      code: 'page_size',
      name: '分页大小',
      valueType: 'number',
      value: '20',
      description: '列表默认条数',
      explanation: '补充分页变量',
    });

    expect(parsed.value).toEqual({
      code: 'page_size',
      name: '分页大小',
      valueType: 'number',
      value: 20,
      description: '列表默认条数',
      explanation: '补充分页变量',
    });
    expect(parsed.warnings).toBeUndefined();
  });

  it('accepts { variables: [...] } and bare arrays, taking the first item', () => {
    const fromList = normalizeModuleVariableDraft({
      variables: [{ code: 'theme', valueType: 'object', value: '{"mode":"dark"}' }],
    });
    expect((fromList.value as any).value).toEqual({ mode: 'dark' });
    // 没给 name 时用编码兜底
    expect((fromList.value as any).name).toBe('theme');

    const fromArray = normalizeModuleVariableDraft([{ code: 'enabled', valueType: 'boolean', value: 'true' }]);
    expect((fromArray.value as any).value).toBe(true);
  });

  it('sanitizes the code and warns when it changes', () => {
    const parsed = normalizeModuleVariableDraft({ code: 'site name', valueType: 'string', value: 'x' });
    expect((parsed.value as any).code).toBe('site_name');
    expect(parsed.warnings?.join('；')).toContain('已整理为 site_name');
  });

  it('falls back to string for unsupported types and warns', () => {
    const parsed = normalizeModuleVariableDraft({ code: 'query', valueType: 'array', value: [1, 2] });
    expect((parsed.value as any).valueType).toBe('string');
    expect((parsed.value as any).value).toBe('[1,2]');
    expect(parsed.warnings?.join('；')).toContain('已按 string 处理');
  });

  it('rejects existing codes, empty codes and unreadable records', () => {
    expect(normalizeModuleVariableDraft({ code: 'site_name' }, ['site_name']).error).toContain('已存在');
    expect(normalizeModuleVariableDraft({ code: '站点名称' }).error).toContain('不合法');
    expect(normalizeModuleVariableDraft({ name: '站点名称' }).error).toContain('变量编码');
    expect(normalizeModuleVariableDraft('不是 JSON').error).toContain('JSON');
  });
});

describe('parseModuleVariableDraft', () => {
  it('prefers structured schema over text', () => {
    const parsed = parseModuleVariableDraft({
      content: '{"code":"from_text"}',
      result: { schema: { code: 'from_schema' }, content: '{"code":"from_text"}' },
    } as any);
    expect((parsed.value as any).code).toBe('from_schema');
  });

  it('extracts JSON from a fenced block and carries the stream explanation', () => {
    const parsed = parseModuleVariableDraft({
      content: '说明：\n```json\n{"code":"site_title","valueType":"string","value":"平台"}\n```',
      result: { explanation: '为模块补充标题变量' },
    } as any);
    expect((parsed.value as any).code).toBe('site_title');
    expect((parsed.value as any).explanation).toBe('为模块补充标题变量');
  });

  it('returns a readable error when no JSON exists', () => {
    const parsed = parseModuleVariableDraft({ content: '不是 JSON', result: {} } as any);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('buildModuleVariableContext', () => {
  it('caps existing variables and carries modules / current draft', () => {
    const context = buildModuleVariableContext({
      existing: Array.from({ length: 70 }, (_, index) => ({ code: `v${index}`, valueType: 'string' })),
      modules: Array.from({ length: 60 }, (_, index) => ({ name: `模块 ${index}` })),
      current: {
        code: 'page_size',
        name: '分页大小',
        valueType: 'number',
        value: 20,
        description: '',
        explanation: '',
      },
    });

    expect((context.existingVariables as unknown[]).length).toBe(60);
    expect((context.modules as unknown[]).length).toBe(50);
    expect((context.currentVariable as any).code).toBe('page_size');
    expect(context.variableSchema).toBeTruthy();
  });
});

describe('formatModuleVariablePreview', () => {
  it('prints the draft fields in reading order', () => {
    const text = formatModuleVariablePreview({
      code: 'page_size',
      name: '分页大小',
      valueType: 'number',
      value: 20,
      description: '列表默认条数',
      explanation: '',
    });

    expect(text).toContain('编码：page_size');
    expect(text).toContain('名称：分页大小');
    expect(text).toContain('值类型：数字');
    expect(text).toContain('默认值：20');
    expect(formatModuleVariablePreview(null)).toBe('没有可应用的变量');
  });
});
