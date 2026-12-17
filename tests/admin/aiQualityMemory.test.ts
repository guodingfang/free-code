import { describe, expect, it } from 'vitest';
import { toMemoryUsages, toItem } from '../../apps/admin/src/api/modules/aiItems';
import { toAdoptionMemories, toExemplarStats } from '../../apps/admin/src/api/modules/aiQuality';

/**
 * 记忆页「最近命中」与 adoption memories 的归一化。
 * 关键点：`null`（取不到）不能变 0；`unavailable=true` 整体按取不到处理；
 * `missing: true` 的记忆必须保留；`source=null` 归成 unknown。
 */
describe('toMemoryUsages · 最近命中归一化', () => {
  it('空窗口是 0 不是 null', () => {
    const result = toMemoryUsages({ days: 30, limit: 20, total: 0, hitTotal: 0, usages: [] });
    expect(result.total).toBe(0);
    expect(result.hitTotal).toBe(0);
    expect(result.unavailable).toBe(false);
    expect(result.usages).toEqual([]);
  });

  it('unavailable=true 时 total/hitTotal 强制为 null，不能显示成 0', () => {
    const result = toMemoryUsages({ total: null, hitTotal: null, usages: [], unavailable: true });
    expect(result.unavailable).toBe(true);
    expect(result.total).toBeNull();
    expect(result.hitTotal).toBeNull();
  });

  it('响应为空 / null 时整体按取不到处理', () => {
    const result = toMemoryUsages(null);
    expect(result.unavailable).toBe(true);
    expect(result.total).toBeNull();
    expect(result.usages).toEqual([]);
  });

  it('字符串型计数转数值，bySource 保留 user/eval', () => {
    const result = toMemoryUsages({
      days: '30',
      limit: '20',
      total: '24',
      hitTotal: '68',
      bySource: { eval: '15', user: '9' },
    });
    expect(result.days).toBe(30);
    expect(result.total).toBe(24);
    expect(result.hitTotal).toBe(68);
    expect(result.bySource).toEqual({ eval: 15, user: 9 });
  });

  it('missing 的记忆保留，source=null 记 unknown', () => {
    const result = toMemoryUsages({
      total: 1,
      hitTotal: 2,
      usages: [
        {
          messageId: 'm1',
          traceId: null,
          scene: 'page_generate_from_plan',
          source: null,
          createdAt: '2026-12-03 15:06:18',
          items: [
            { id: 'i1', title: '记忆标题', kind: 'UNKNOWN_PROP', status: 'active' },
            { id: 'missing-id', title: '（已删除）', missing: true },
          ],
        },
      ],
    });
    expect(result.usages).toHaveLength(1);
    expect(result.usages[0].source).toBe('unknown');
    expect(result.usages[0].items).toHaveLength(2);
    expect(result.usages[0].items[0].status).toBe('active');
    expect(result.usages[0].items[1].missing).toBe(true);
  });

  it('记忆项缺 id 且缺标题时丢弃；未知 status 归 null', () => {
    const result = toMemoryUsages({
      usages: [{ messageId: 'm1', items: [{ status: 'weird' }, { id: 'i1', status: 'weird' }] }],
    });
    expect(result.usages[0].items).toHaveLength(1);
    expect(result.usages[0].items[0].status).toBeNull();
  });
});

describe('adoption memories 归一化', () => {
  it('保留 id/title/kind/status，缺 id 的丢弃', () => {
    const memories = toAdoptionMemories([
      { id: 'm1', title: 'ChartPro 没有 legendPosition', kind: 'UNKNOWN_PROP', status: 'active' },
      { title: '无 id' },
    ]);
    expect(memories).toEqual([
      { id: 'm1', title: 'ChartPro 没有 legendPosition', kind: 'UNKNOWN_PROP', status: 'active' },
    ]);
  });

  it('缺失 / 非数组返回空数组', () => {
    expect(toAdoptionMemories(undefined)).toEqual([]);
    expect(toAdoptionMemories({})).toEqual([]);
  });
});

describe('items 新增来源 auto-sample', () => {
  it('auto-sample 不被当成未知来源', () => {
    const item = toItem({ id: 'i1', source: 'auto-sample', status: 'pending' });
    expect(item?.source).toBe('auto-sample');
  });
});

describe('toExemplarStats · 范例池统计', () => {
  it('补上 distinctPrompts 与 bySource，字符串计数转数值', () => {
    const stats = toExemplarStats({
      exemplarCount: 186,
      distinctPrompts: '35',
      bySource: { user: '51', eval: 112, unknown: '23' },
      moduleCount: 1,
      hitTotal: '604',
    });
    expect(stats.exemplarCount).toBe(186);
    expect(stats.distinctPrompts).toBe(35);
    expect(stats.bySource).toEqual({ user: 51, eval: 112, unknown: 23 });
    expect(stats.hitTotal).toBe(604);
  });

  it('缺失字段补 0，不抛错', () => {
    expect(toExemplarStats(null)).toEqual({
      exemplarCount: 0,
      distinctPrompts: 0,
      bySource: { user: 0, eval: 0, unknown: 0 },
      moduleCount: 0,
      hitTotal: 0,
    });
  });
});
