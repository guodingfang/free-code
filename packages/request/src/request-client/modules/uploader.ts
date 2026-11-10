import type { RequestClient } from '../request-client';
import type { RequestClientConfig } from '../types';

/** multipart 字段值；数组会拆成同名重复 part */
type UploadFieldValue = string | number | boolean | Blob | null | undefined;
type UploadFields = Record<string, UploadFieldValue | UploadFieldValue[]> & { file: Blob };

const isEmpty = (value: UploadFieldValue) => value === null || value === undefined || value === '';

/**
 * 文件上传：`file` 必传，其余字段按 multipart part 追加。
 *
 * 实例默认带 `application/json`，axios 1.x 见到它会把 FormData 序列化成 JSON，后端直接报
 * 「不支持的 Content-Type」；这里显式声明 multipart，浏览器适配器会对 FormData 清掉该头并补 boundary。
 * 不要手写带 boundary 的字符串，浏览器会连同自己的 boundary 再包一层。
 */
class FileUploader {
  private client: RequestClient;

  constructor(client: RequestClient) {
    this.client = client;
  }

  public upload<T = any>(url: string, data: UploadFields, config?: RequestClientConfig): Promise<T> {
    const formData = new FormData();
    for (const [key, value] of Object.entries(data)) {
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        if (!isEmpty(item)) formData.append(key, item instanceof Blob ? item : String(item));
      }
    }

    return this.client.post<T>(url, formData, {
      ...config,
      headers: {
        'Content-Type': 'multipart/form-data',
        ...config?.headers,
      },
    });
  }
}

export { FileUploader };
export type { UploadFields };
