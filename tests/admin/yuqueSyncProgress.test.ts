import { describe, expect, it } from 'vitest';
import type { YuqueSyncResult } from '../../apps/admin/src/api/modules/knowledge';
import {
  EMPTY_YUQUE_TOTALS,
  mergeYuqueBatch,
  nextYuqueStart,
  yuqueSyncOutcome,
  type YuqueSyncTotals,
} from '../../apps/admin/src/views/knowledge/documents/components/YuqueDialog/yuqueSyncProgress';

const batch = (overrides: Partial<YuqueSyncResult> = {}): YuqueSyncResult => ({
  namespace: 'odbrqo/iy538z',
  bookId: 44706074,
  tocRootUuid: 'PadZwS2rag4GaVJw',
  scanned: 200,
  total: 374,
  created: 190,
  updated: 0,
  unchanged: 1,
  skipped: 7,
  failed: 2,
  archived: 0,
  truncated: true,
  nextStart: 200,
  skips: ['a(slug): 格式 lakesheet 不支持 Markdown 导出'],
  errors: ['b(slug): 语雀文档没有正文'],
  detailsTruncated: false,
  jobId: 'job-1',
  costMs: 9000,
  ...overrides,
});

describe('mergeYuqueBatch · 跨批次累加', () => {
  it('scanned 必须跨批相加：只显示单批会让「已处理 200 / 共 374」永远停在 200', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch());
    const second = mergeYuqueBatch(first, batch({ scanned: 174, truncated: false, nextStart: null }));
    expect(second.scanned).toBe(374);
    expect(second.batches).toBe(2);
  });

  it('各类计数逐批累加', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch());
    const second = mergeYuqueBatch(
      first,
      batch({ created: 10, skipped: 3, failed: 1, unchanged: 4, scanned: 20, truncated: false }),
    );
    expect(second.created).toBe(200);
    expect(second.skipped).toBe(10);
    expect(second.failed).toBe(3);
    expect(second.unchanged).toBe(5);
  });

  it('total 取最新一批（子树总数不变，但要以服务端最后一次为准）', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch({ total: 374 }));
    const second = mergeYuqueBatch(first, batch({ total: 380 }));
    expect(second.total).toBe(380);
  });

  it('truncated / nextStart 只看最后一批，否则循环停不下来', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch({ truncated: true, nextStart: 200 }));
    const second = mergeYuqueBatch(first, batch({ truncated: false, nextStart: null }));
    expect(second.truncated).toBe(false);
    expect(second.nextStart).toBeNull();
  });

  it('skips 与 errors 累加，并限制总条数', () => {
    let totals: YuqueSyncTotals = EMPTY_YUQUE_TOTALS;
    for (let index = 0; index < 4; index += 1) {
      totals = mergeYuqueBatch(totals, batch({ skips: Array.from({ length: 50 }, (_, i) => `skip-${index}-${i}`) }));
    }
    expect(totals.skips).toHaveLength(100);
  });

  it('detailsTruncated 一旦为 true 不再回退成 false', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch({ detailsTruncated: true }));
    const second = mergeYuqueBatch(first, batch({ detailsTruncated: false }));
    expect(second.detailsTruncated).toBe(true);
  });

  it('耗时累加，jobId 取最后一次', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch({ costMs: 9000, jobId: 'job-1' }));
    const second = mergeYuqueBatch(first, batch({ costMs: 1000, jobId: 'job-2' }));
    expect(second.costMs).toBe(10000);
    expect(second.jobId).toBe('job-2');
  });

  it('bookId / namespace 缺失时保留上一批的值', () => {
    const first = mergeYuqueBatch(EMPTY_YUQUE_TOTALS, batch());
    const second = mergeYuqueBatch(first, batch({ bookId: 0 as never, namespace: '' }));
    expect(second.namespace).toBe('odbrqo/iy538z');
  });
});

describe('yuqueSyncOutcome · 四种结果', () => {
  const base = { ...EMPTY_YUQUE_TOTALS, total: 374, scanned: 374 };

  it('全部完成', () => {
    expect(yuqueSyncOutcome({ ...base })).toBe('done');
  });

  it('只跳过算正常结果，不能当失败', () => {
    expect(yuqueSyncOutcome({ ...base, skipped: 25 })).toBe('skipped');
  });

  it('有失败即部分成功', () => {
    expect(yuqueSyncOutcome({ ...base, failed: 2 })).toBe('partial');
  });

  it('被截断时优先提示未跑完', () => {
    expect(yuqueSyncOutcome({ ...base, truncated: true, failed: 3 })).toBe('incomplete');
  });
});

describe('nextYuqueStart · 续扫游标', () => {
  it('不截断就停', () => {
    expect(nextYuqueStart(batch({ truncated: false }))).toBeNull();
  });

  it('用服务端给的 nextStart，不要自己算 start + limit', () => {
    expect(nextYuqueStart(batch({ truncated: true, nextStart: 187 }))).toBe(187);
  });

  it('截断却没有游标时停下，避免死循环', () => {
    expect(nextYuqueStart(batch({ truncated: true, nextStart: null }))).toBeNull();
  });
});
