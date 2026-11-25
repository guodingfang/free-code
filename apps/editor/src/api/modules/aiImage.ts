import { requestClient } from '@/api/request';
import { resolveApiUrl } from '@free-code/utils';

/**
 * AI 看图用的临时参考图（`/api/ai/images/**`）。
 *
 * 与知识库 OCR 的区别：这里只给模型看，**不进 PageSchema**，7 天后自动失效。
 * 该模块走深导入、不进 `api/index.ts` 桶：图片相关只在 AI 面板里用，没必要进共享 api chunk。
 */

export interface AiImageVO {
  imageId: string;
  filename: string;
  contentType: 'image/png' | 'image/jpeg';
  /** ⚠️ 后端把所有 Long 序列化成字符串；做运算前要 Number() */
  size: string;
  width: number;
  height: number;
  /** yyyy-MM-dd HH:mm:ss */
  expiresAt: string;
}

export { AI_IMAGE_ACCEPT, AI_IMAGE_MAX_BYTES, AI_IMAGE_MAX_COUNT, validateAiImageFile } from './aiImageLimits';

export async function uploadAiImageApi(file: File): Promise<AiImageVO> {
  const form = new FormData();
  form.append('file', file);
  return requestClient.post<AiImageVO>('/ai/images/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  });
}

/** 走信封的元数据查询，用来校验图片是否还在有效期内 */
export function getAiImageDetailApi(imageId: string): Promise<AiImageVO | null> {
  return requestClient.get<AiImageVO | null>('/ai/images/detail', { params: { id: imageId } });
}

/** 缩略图地址：二进制接口，必须配 `fetchAuthenticatedBlob` 使用，不能塞进 `<img src>` */
export function aiImageRawUrl(imageId: string): string {
  return resolveApiUrl(`/ai/images/raw?id=${encodeURIComponent(imageId)}`);
}
