import { describe, expect, it, vi } from 'vitest';
import { loadChunkWithRetry } from '../../apps/editor/src/ai/assistant/panelLoader';

describe('loadChunkWithRetry · 按需 chunk 加载', () => {
  it('一次成功就返回，不会白重试', async () => {
    const load = vi.fn(async () => 'panel');
    const result = await loadChunkWithRetry(load);
    expect(result).toEqual({ ok: true, value: 'panel' });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('首次失败后自动重试，第二次成功也算成功', async () => {
    let calls = 0;
    const load = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('504 Outdated Optimize Dep');
      return 'panel';
    });
    const result = await loadChunkWithRetry(load);
    expect(result).toEqual({ ok: true, value: 'panel' });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('两次都失败时给出错误原文，供「重新加载」旁展示原因', async () => {
    const load = vi.fn(async () => {
      throw new Error('Failed to fetch dynamically imported module');
    });
    const result = await loadChunkWithRetry(load);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('Failed to fetch dynamically imported module');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('默认只重试一次：三次失败不会悄悄跑第三次', async () => {
    const load = vi.fn(async () => {
      throw new Error('boom');
    });
    await loadChunkWithRetry(load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('非 Error 抛出也能收敛成可读文案', async () => {
    const load = vi.fn(async () => {
      throw 'string failure';
    });
    const result = await loadChunkWithRetry(load);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('string failure');
  });
});
