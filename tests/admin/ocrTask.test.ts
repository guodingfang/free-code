import { describe, expect, it } from 'vitest';
import { resolvePageCount } from '../../apps/admin/src/views/knowledge/documents/pageCount';

describe('resolvePageCount · 「共 N 页」口径', () => {
  it('优先用后端 pageCount', () => {
    expect(resolvePageCount(8, [3, 8])).toBe(8);
  });

  it('同步 OCR 的 pageCount 是 null，用切块 pageEnd 最大值兜底', () => {
    expect(resolvePageCount(null, [2, 5, 3])).toBe(5);
  });

  it('pageCount 为 0 时也走兜底（0 不是有效页数）', () => {
    expect(resolvePageCount(0, [4])).toBe(4);
  });

  it('两处都没有就返回 null，界面不显示页数而不是显示 0', () => {
    expect(resolvePageCount(null, [])).toBeNull();
    expect(resolvePageCount(undefined, [null, undefined])).toBeNull();
  });

  it('忽略切块里的 null', () => {
    expect(resolvePageCount(null, [null, 6, null])).toBe(6);
  });
});
