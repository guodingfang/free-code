import { describe, expect, it } from 'vitest';
import type { AiStreamDone } from '../../packages/ai/src/stream/types';
import {
  buildStyleSetContext,
  parseStyleSetDraft,
  toCodeSuggestion,
  type StyleSetDraft,
} from '../../packages/ai/src/drafts/styleSetDraft';

type DoneInput = Omit<Partial<AiStreamDone>, 'result'> & { result?: Partial<AiStreamDone['result']> };

function done(input: DoneInput = {}): AiStreamDone {
  const { result, ...rest } = input;
  return {
    conversationId: 'c1',
    messageId: 'm1',
    finishReason: 'stop',
    content: '',
    truncated: false,
    ...rest,
    result: { type: 'raw', parseOk: true, validated: false, ...result },
  };
}

describe('parseStyleSetDraft', () => {
  it('优先结构化 schema，只保留词表内的 token 并列出被忽略的键', () => {
    const parsed = parseStyleSetDraft(
      done({
        result: {
          schema: {
            name: '青山绿',
            description: '绿色能源场景',
            code: 'Green Energy!',
            mode: 'light',
            tokens: { '--primary-color': '#2f8f5b', '--unknown-token': '#123456' },
            explanation: '主色深绿',
          },
          explanation: '兜底说明',
        },
      }),
    );

    expect(parsed.error).toBeUndefined();
    const draft = parsed.value as StyleSetDraft;
    expect(draft.name).toBe('青山绿');
    expect(draft.code).toBe('green_energy');
    expect(draft.mode).toBe('light');
    expect(draft.tokens).toEqual({ '--primary-color': '#2f8f5b' });
    expect(draft.ignoredKeys).toEqual(['--unknown-token']);
    expect(draft.source).toBe('structured');
    expect(draft.explanation).toBe('主色深绿');
  });

  it('结构化结果没有 tokens 时继续尝试正文里的 JSON 代码围栏', () => {
    const parsed = parseStyleSetDraft(
      done({
        result: { schema: { name: '只有名字' } },
        content: '```json\n{"styleSet":{"name":"深色","tokens":{"--background-color":"#101010"}}}\n```',
      }),
    );

    const draft = parsed.value as StyleSetDraft;
    expect(draft.name).toBe('深色');
    expect(draft.tokens).toEqual({ '--background-color': '#101010' });
    expect(draft.source).toBe('text');
  });

  it('mode 缺省时回落 both，无法识别时报错', () => {
    const inferred = parseStyleSetDraft(done({ content: '{"tokens":{"--primary-color":"#2f8f5b"}}' }));
    expect((inferred.value as StyleSetDraft).mode).toBe('both');

    const failed = parseStyleSetDraft(done({ content: '这次先给你一点设计建议，没有 JSON。' }));
    expect(failed.value).toBeNull();
    expect(failed.error).toContain('JSON');
  });

  it('词表外的 token 全部被忽略时不算有效草稿', () => {
    const parsed = parseStyleSetDraft(done({ content: '{"tokens":{"--unknown-token":"#123456"}}' }));
    expect(parsed.value).toBeNull();
  });
});

describe('toCodeSuggestion', () => {
  it('小写化并把非法字符收敛成下划线，去掉首尾分隔符', () => {
    expect(toCodeSuggestion('  Green Energy! ')).toBe('green_energy');
    expect(toCodeSuggestion('__Dark--Theme__')).toBe('dark--theme');
    expect(toCodeSuggestion('')).toBe('');
  });
});

describe('buildStyleSetContext', () => {
  it('始终带词表；有草稿时附带 currentStyleSet 供「继续调整」', () => {
    const empty = buildStyleSetContext(null);
    expect(empty.currentStyleSet).toBeUndefined();
    const schema = empty.styleSetSchema as Record<string, unknown>;
    expect(Array.isArray(schema.tokens)).toBe(true);

    const draft: StyleSetDraft = {
      name: '深色',
      description: '科技感',
      code: 'dark',
      mode: 'dark',
      tokens: { '--background-color': '#101010' },
      explanation: '',
      ignoredKeys: [],
      source: 'text',
    };
    const withDraft = buildStyleSetContext(draft);
    expect(withDraft.currentStyleSet).toEqual({
      name: '深色',
      description: '科技感',
      mode: 'dark',
      tokens: { '--background-color': '#101010' },
    });
  });
});
