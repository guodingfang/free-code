import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageApiClient } from '../../packages/utils/src/pageApiRequest';
import { executeDownloadRequest } from '../../packages/store/src/modules/data/requestPipeline';

/**
 * 导出请求的关键差异都在这条路径上：
 * 1. **不能带 `apiResult`** —— 那是按 JSON 信封判成功码的，拿 Blob 去取 `data` 只会失败
 * 2. 必须显式 `responseType: 'blob'`
 * 3. 文件名从响应头解析
 */
const baseInput = {
  definition: {
    id: 'api_export',
    name: '导出',
    sourceType: 'api',
    url: '/neClearBill/exportDay',
    method: 'POST',
    headers: {},
    params: {},
    body: {},
  },
  params: { targetDateArray: ['2026-12-10', '2026-12-10'] },
  argModes: {},
  requestConfig: {},
  moduleEnvs: {},
  moduleInterceptors: {},
  pageModuleId: undefined,
  ruleContext: {},
} as any;

describe('executeDownloadRequest', () => {
  afterEach(() => vi.restoreAllMocks());

  it('按 blob 取回，且请求上不带 apiResult', async () => {
    const blob = new Blob(['file-content'], { type: 'application/vnd.ms-excel' });
    const spy = vi.spyOn(pageApiClient, 'request').mockResolvedValue({
      data: blob,
      headers: { 'content-disposition': 'attachment; filename="%E6%97%A5%E8%B4%A6%E5%8D%95.xlsx"' },
    } as any);

    const result = await executeDownloadRequest(baseInput);

    expect(result.blob).toBe(blob);
    expect(result.filename).toBe('日账单.xlsx');
    const config = spy.mock.calls[0][0] as any;
    expect(config.responseType).toBe('blob');
    expect(config.apiResult).toBeUndefined();
  });

  it('后端没给文件名时用兜底名', async () => {
    vi.spyOn(pageApiClient, 'request').mockResolvedValue({ data: new Blob(['x']), headers: {} } as any);
    const result = await executeDownloadRequest(baseInput, '导出的账单.xlsx');
    expect(result.filename).toBe('导出的账单.xlsx');
  });

  it('请求带上接口的方法与 url（不是写死的 GET）', async () => {
    const spy = vi.spyOn(pageApiClient, 'request').mockResolvedValue({ data: new Blob(['x']), headers: {} } as any);
    await executeDownloadRequest(baseInput);
    const config = spy.mock.calls[0][0] as any;
    expect(config.method).toBe('POST');
    expect(String(config.url)).toContain('/neClearBill/exportDay');
  });
});
