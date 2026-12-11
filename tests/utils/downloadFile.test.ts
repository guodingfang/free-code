import { describe, expect, it } from 'vitest';
import { readDownloadFilename } from '../../packages/utils/src/pageApiRequest';

/**
 * 导出文件名解析：后端两种写法都有（`Content-Disposition` 或裸 `filename` 头），
 * 目标项目的导出接口用后者，而且中文名是 encodeURIComponent 过的。
 */
describe('readDownloadFilename', () => {
  it('优先读 Content-Disposition 的 filename', () => {
    expect(readDownloadFilename({ 'content-disposition': 'attachment; filename="day-bill.xlsx"' })).toBe(
      'day-bill.xlsx',
    );
  });

  it('兼容 RFC 5987 的 filename*', () => {
    expect(
      readDownloadFilename({ 'content-disposition': "attachment; filename*=UTF-8''%E7%BB%93%E7%AE%97.xlsx" }),
    ).toBe('结算.xlsx');
  });

  it('回退到裸 filename 头（原项目的导出接口就是这么给的）', () => {
    expect(readDownloadFilename({ filename: encodeURIComponent('日账单2026-12.xlsx') })).toBe('日账单2026-12.xlsx');
  });

  it('都没有时用兜底名', () => {
    expect(readDownloadFilename({}, 'fallback.xlsx')).toBe('fallback.xlsx');
    expect(readDownloadFilename(undefined)).toBe('download');
  });

  it('文件名里带分号引号也能取出来', () => {
    expect(readDownloadFilename({ 'content-disposition': 'attachment; filename="a b.xlsx"; size=1' })).toBe('a b.xlsx');
  });
});
