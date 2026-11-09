import { describe, expect, it } from 'vitest';
import { formatRawOutput, looksLikeJsonOutput } from '../../packages/ai/src/chat/format';

describe('formatRawOutput', () => {
  it('pretty-prints bare JSON', () => {
    const output = formatRawOutput('{"a":1,"b":{"c":2}}');
    expect(output.isJson).toBe(true);
    expect(output.language).toBe('json');
    expect(output.text).toBe('{\n  "a": 1,\n  "b": {\n    "c": 2\n  }\n}');
  });

  it('strips a json fence before formatting', () => {
    const output = formatRawOutput('```json\n{"name":"客户列表"}\n```');
    expect(output.isJson).toBe(true);
    expect(output.text).toBe('{\n  "name": "客户列表"\n}');
  });

  it('keeps truncated JSON as-is but still marks it as json', () => {
    const output = formatRawOutput('{"elements":[{"id":"root"');
    expect(output.isJson).toBe(true);
    expect(output.language).toBe('json');
    expect(output.text).toBe('{"elements":[{"id":"root"');
  });

  it('keeps a non-json fence language', () => {
    const output = formatRawOutput('```ts\nconst value = 1;\n```');
    expect(output).toMatchObject({ text: 'const value = 1;', language: 'ts', isJson: false });
  });

  it('returns plain text untouched', () => {
    expect(formatRawOutput('模型没有返回结构')).toEqual({ text: '模型没有返回结构', language: '', isJson: false });
  });

  it('handles empty input', () => {
    expect(formatRawOutput('   ')).toEqual({ text: '', language: '', isJson: false });
  });
});

describe('looksLikeJsonOutput', () => {
  it('detects bare and fenced JSON', () => {
    expect(looksLikeJsonOutput('  {"version":1}')).toBe(true);
    expect(looksLikeJsonOutput('[1,2,3]')).toBe(true);
    expect(looksLikeJsonOutput('```json\n{"version":1}\n```')).toBe(true);
  });

  it('does not treat prose as JSON', () => {
    expect(looksLikeJsonOutput('已生成页面结构，请查看变更摘要。')).toBe(false);
    expect(looksLikeJsonOutput('')).toBe(false);
  });
});
