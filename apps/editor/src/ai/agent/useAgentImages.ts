import { computed, onUnmounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { fetchAuthenticatedBlob, revokeBlobUrl } from '@free-code/utils';
import {
  AI_IMAGE_MAX_COUNT,
  aiImageRawUrl,
  uploadAiImageApi,
  validateAiImageFile,
  type AiImageVO,
} from '@/api/modules/aiImage';

export interface AgentAttachedImage {
  imageId: string;
  filename: string;
  /** 本地 objectURL；失效 / 卸载时必须 revoke */
  previewUrl: string;
  width: number;
  height: number;
  expiresAt: string;
}

/**
 * Agent 的参考图：先上传拿 imageId，再随 run 一起提交。
 *
 * 图片只存在 7 天 / 也可能被删除，所以缩略图加载失败要能就地剔除，
 * 而不是留一张破图让用户以为已附加。
 */
export function useAgentImages() {
  const images = ref<AgentAttachedImage[]>([]);
  const uploading = ref(false);

  const count = computed(() => images.value.length);
  const canAdd = computed(() => count.value < AI_IMAGE_MAX_COUNT);
  const imageIds = computed(() => images.value.map((item) => item.imageId));

  const release = (image: AgentAttachedImage) => revokeBlobUrl(image.previewUrl);

  const clear = () => {
    images.value.forEach(release);
    images.value = [];
  };

  /**
   * 把当前图片「移交」出去（发送后挂到消息气泡上）：
   * 清空输入区但**不 revoke**，否则气泡里的缩略图会立刻变成破图。
   */
  const detach = (): AgentAttachedImage[] => {
    const detached = images.value;
    images.value = [];
    return detached;
  };

  const remove = (imageId: string) => {
    const target = images.value.find((item) => item.imageId === imageId);
    if (target) release(target);
    images.value = images.value.filter((item) => item.imageId !== imageId);
  };

  const loadPreview = async (image: AiImageVO): Promise<string> => {
    try {
      const result = await fetchAuthenticatedBlob(aiImageRawUrl(image.imageId));
      return result.objectUrl;
    } catch {
      return '';
    }
  };

  /** 逐个上传：并发上传在弱网下更容易撞配额，且失败时不好定位是哪一张 */
  const add = async (files: File[]) => {
    if (!files.length) return;
    const room = AI_IMAGE_MAX_COUNT - count.value;
    if (room <= 0) {
      ElMessage.warning(`一次最多带 ${AI_IMAGE_MAX_COUNT} 张参考图`);
      return;
    }
    const accepted: File[] = [];
    for (const file of files.slice(0, room)) {
      const reason = validateAiImageFile(file);
      if (reason) {
        ElMessage.warning(`${file.name}：${reason}`);
        continue;
      }
      accepted.push(file);
    }
    if (files.length > room) {
      ElMessage.warning(`一次最多带 ${AI_IMAGE_MAX_COUNT} 张，多余的已忽略`);
    }
    if (!accepted.length) return;

    uploading.value = true;
    try {
      for (const file of accepted) {
        try {
          const uploaded = await uploadAiImageApi(file);
          const previewUrl = await loadPreview(uploaded);
          images.value = [
            ...images.value,
            {
              imageId: uploaded.imageId,
              filename: uploaded.filename || file.name,
              previewUrl,
              width: uploaded.width,
              height: uploaded.height,
              expiresAt: uploaded.expiresAt,
            },
          ];
        } catch (error) {
          ElMessage.error(`${file.name} 上传失败：${error instanceof Error ? error.message : '请稍后重试'}`);
        }
      }
    } finally {
      uploading.value = false;
    }
  };

  /** 某张图失效（缩略图取不到）：直接摘掉，避免带着坏 id 提交 */
  const dropBroken = (imageId: string) => remove(imageId);

  /**
   * 后端把下游的 1100 统一包成 code 1200，真实码只在 message 前缀里
   * （如 `1100: 图片不存在或已过期，请重新上传`），所以按文本判断。
   */
  const isExpiredImageError = (message: string) => /(^|\D)1100(\D|$)/.test(message) || message.includes('过期');

  onUnmounted(clear);

  return { images, uploading, count, canAdd, imageIds, add, remove, detach, clear, dropBroken, isExpiredImageError };
}
