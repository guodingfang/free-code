import { describe, expect, it } from 'vitest';
import { resolveAiPageGenerateUrl, resolveAiStreamUrl } from '../../packages/ai/src/stream/chatStream';

describe('AI 流式接口地址', () => {
  it('默认 baseURL 只出现一个 /api', () => {
    expect(resolveAiStreamUrl()).toBe('/api/ai/chat/stream');
    expect(resolveAiPageGenerateUrl()).toBe('/api/ai/page/generate');
  });

  it('传入已含 /api 的地址时不再追加', () => {
    expect(resolveAiStreamUrl('/api')).toBe('/api/ai/chat/stream');
    expect(resolveAiPageGenerateUrl('/api/')).toBe('/api/ai/page/generate');
  });

  it('支持传 origin', () => {
    expect(resolveAiStreamUrl('http://192.168.9.147:8080')).toBe('http://192.168.9.147:8080/api/ai/chat/stream');
    expect(resolveAiPageGenerateUrl('http://192.168.9.147:8080')).toBe(
      'http://192.168.9.147:8080/api/ai/page/generate',
    );
  });

  it('空值回落到 /api', () => {
    expect(resolveAiStreamUrl('')).toBe('/api/ai/chat/stream');
    expect(resolveAiPageGenerateUrl('   ')).toBe('/api/ai/page/generate');
  });
});
