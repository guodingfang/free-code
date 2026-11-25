/**
 * AI 参考图的限额与前端预校验。
 * 单独成文件、不 import 任何 `@/api`：测试侧 `@/*` 指向 editor，
 * 一旦把请求客户端链带进类型检查，就会连 editor 整条依赖一起拖进来。
 */

/** 单次生成最多带 4 张；超过后端返回 1001（Agent 路由是 HTTP 422） */
export const AI_IMAGE_MAX_COUNT = 4;
/** 单张上限 4MB，后端按文件内容判断格式（改扩展名无效） */
export const AI_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const AI_IMAGE_ACCEPT = 'image/png,image/jpeg';

/** 返回 null 表示通过；否则是给用户看的拒绝原因 */
export function validateAiImageFile(file: { type: string; size: number; name: string }): string | null {
  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    return '只支持 PNG / JPEG 图片（改扩展名无效，后端按文件内容判断）';
  }
  if (file.size <= 0) return '图片为空，请重新选择';
  if (file.size > AI_IMAGE_MAX_BYTES) return '图片超过 4MB，请压缩后再传';
  return null;
}
