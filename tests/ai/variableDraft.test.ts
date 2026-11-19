import { describe, expect, it } from 'vitest';
import type { PageVariable } from '../../packages/types/src/index';
import { collectPageFields } from '../../packages/ai/src/drafts/pageFields';
import {
  buildVariableContext,
  formatVariablePreview,
  normalizeVariableDraft,
  parseVariableDraft,
} from '../../packages/ai/src/drafts/variableDraft';

const EXISTING: PageVariable[] = [{ name: 'keyword', type: 'string', defaultValue: '', description: '关键词' }];

describe('normalizeVariableDraft', () => {
  it('rebuilds defaults by type and skips existing names', () => {
    const parsed = normalizeVariableDraft(
      {
        variables: [
          { name: 'keyword', type: 'string', defaultValue: 'ignored', description: '重复' },
          { name: 'page', type: 'number', defaultValue: '2' },
          { name: 'loading', type: 'boolean', defaultValue: '1' },
          { name: 'searchParams', type: 'object', defaultValue: '{"size":20}' },
          { name: 'query', type: 'array', defaultValue: [1, 2] },
          { name: 'when', type: 'date', defaultValue: 'x' },
        ],
      },
      EXISTING,
    );

    const items = (parsed.value as any).items;
    expect(items).toHaveLength(5);
    expect(items[0].variable).toEqual({ name: 'page', type: 'number', defaultValue: 2, description: '' });
    expect(items[1].variable.defaultValue).toBe(true);
    expect(items[2].variable.defaultValue).toEqual({ size: 20 });
    // 数组是页面变量的合法类型，不再回落成字符串
    expect(items[3].variable).toEqual({ name: 'query', type: 'array', defaultValue: [1, 2], description: '' });
    // 真正不支持的类型才回落 string
    expect(items[4].variable).toEqual({ name: 'when', type: 'string', defaultValue: 'x', description: '' });
    expect(parsed.warnings?.join('；')).toContain('已存在');
    expect(parsed.warnings?.join('；')).toContain('已按 string 处理');
  });

  it('rejects unsafe, malformed and duplicated names', () => {
    const parsed = normalizeVariableDraft(
      {
        variables: [
          { name: '1abc', type: 'string' },
          { name: 'a.b', type: 'string' },
          { name: '__proto__', type: 'string' },
          { name: 'dup', type: 'string' },
          { name: 'dup', type: 'string' },
          { name: 'okName', type: 'string' },
        ],
      },
      [],
    );

    const items = (parsed.value as any).items;
    expect(items).toHaveLength(2);
    expect(items.map((item: any) => item.variable.name)).toEqual(['dup', 'okName']);
    expect(parsed.warnings?.[0]).toContain('4 个变量');
  });

  it('falls back to an empty object for unparsable object defaults and caps the list', () => {
    const variables = Array.from({ length: 40 }, (_, index) => ({
      name: `var${index}`,
      type: 'object',
      defaultValue: 'not json',
    }));
    const parsed = normalizeVariableDraft({ variables }, []);
    const items = (parsed.value as any).items;
    expect(items).toHaveLength(30);
    expect(items[0].variable.defaultValue).toEqual({});
  });

  it('rejects empty or unusable output', () => {
    expect(normalizeVariableDraft({ variables: [] }, []).error).toContain('variables');
    expect(normalizeVariableDraft({ variables: [{ name: '' }] }, []).error).toContain('可新增的变量');
    expect(normalizeVariableDraft('text', []).error).toContain('JSON');
  });
});

describe('parseVariableDraft', () => {
  it('prefers the structured schema', () => {
    const parsed = parseVariableDraft(
      {
        content: '{"variables":[{"name":"fromText","type":"string"}]}',
        result: { schema: { variables: [{ name: 'fromSchema', type: 'number', defaultValue: 1 }] } },
      } as any,
      [],
    );
    expect((parsed.value as any).items[0].variable.name).toBe('fromSchema');
  });

  it('extracts a fenced array', () => {
    const parsed = parseVariableDraft(
      { content: '说明\n```json\n[{"name":"keyword","type":"string"}]\n```', result: {} } as any,
      [],
    );
    expect((parsed.value as any).items[0].variable.name).toBe('keyword');
  });

  it('does not fabricate variables from plain text', () => {
    const parsed = parseVariableDraft({ content: '需要一些查询条件', result: {} } as any, []);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('formatVariablePreview', () => {
  it('lists name, type, default and description', () => {
    const preview = formatVariablePreview({
      explanation: '补充查询条件',
      items: [
        {
          variable: { name: 'keyword', type: 'string', defaultValue: '', description: '关键词' },
          summary: '',
        },
      ],
    });
    expect(preview).toBe('补充查询条件\n\n1. keyword（string）默认值 "" · 关键词');
    expect(formatVariablePreview(null)).toBe('没有可新增的变量');
  });
});

describe('buildVariableContext', () => {
  it('projects existing variables and fields', () => {
    const context = buildVariableContext({
      pageName: '设备列表',
      variables: EXISTING,
      fields: [
        { elementId: 'el_1', elementType: 'Input', elementName: '设备名称', field: 'deviceName', label: '设备名称' },
      ],
    });

    expect(context.pageName).toBe('设备列表');
    expect((context.existingVariables as any[])[0]).toEqual({
      name: 'keyword',
      type: 'string',
      description: '关键词',
      defaultValue: '""',
    });
    expect((context.fields as any[])[0]).toEqual({
      field: 'deviceName',
      label: '设备名称',
      elementType: 'Input',
      elementName: '设备名称',
    });
    expect(context.variableSchema).toBeTruthy();
  });
});

describe('collectPageFields', () => {
  it('collects bound form fields and table columns, deduplicated', () => {
    const elementsMap = {
      el_1: {
        id: 'el_1',
        type: 'Input',
        name: '设备名称',
        config: { props: { formItem: { name: 'deviceName', label: '设备名称' } } },
      },
      el_2: {
        id: 'el_2',
        type: 'Table',
        name: '列表',
        config: {
          props: {
            columns: [
              { field: 'deviceName', title: '设备名称' },
              { field: 'status', title: '状态' },
            ],
          },
        },
      },
      el_3: { id: 'el_3', type: 'Input', name: '未绑定' },
    } as any;

    expect(collectPageFields(elementsMap)).toEqual([
      { elementId: 'el_1', elementType: 'Input', elementName: '设备名称', field: 'deviceName', label: '设备名称' },
      { elementId: 'el_2', elementType: 'Table', elementName: '列表', field: 'status', label: '状态' },
    ]);
    expect(collectPageFields(null)).toEqual([]);
  });
});
