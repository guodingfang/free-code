import { defineComponent, onBeforeUnmount, PropType, ref, watch } from 'vue';
import { fetchAuthenticatedBlob, revokeBlobUrl } from '@free-code/utils';
import { aiImageRawUrl } from '@/api/modules/aiImage';

/**
 * 会话气泡里的参考图缩略图。
 *
 * 历史轮次只有 `imageId`（元数据可能整体缺失），必须按 id 现取：
 * 走 `fetch` + `Authorization` 头（`<img src>` 带不上，网关会回 200 + JSON 破图）。
 *
 * 缓存放在模块级：切会话会反复重挂，不缓存就会反复请求同一批图。
 * 有上限并逐出最旧的一条（同时 revoke，避免 objectURL 泄漏）。
 */
const PREVIEW_CACHE_LIMIT = 60;
const previewCache = new Map<string, string>();

function cacheSet(imageId: string, previewUrl: string) {
  if (previewCache.size >= PREVIEW_CACHE_LIMIT) {
    const oldest = previewCache.keys().next().value;
    if (oldest) {
      revokeBlobUrl(previewCache.get(oldest));
      previewCache.delete(oldest);
    }
  }
  previewCache.set(imageId, previewUrl);
}

/** 面板卸载时统一回收，避免整页生命周期里攒住一堆 blob */
export function clearImagePreviewCache(): void {
  previewCache.forEach((url) => revokeBlobUrl(url));
  previewCache.clear();
}

/** `yyyy-MM-dd HH:mm:ss`（后端按本地时间下发）；解析不了就当没过期，交给请求失败兜底 */
function isExpired(expiresAt?: string): boolean {
  if (!expiresAt) return false;
  const parsed = Date.parse(expiresAt.replace(' ', 'T'));
  if (!Number.isFinite(parsed)) return false;
  return parsed <= Date.now();
}

const frameClass = 'block size-20 overflow-hidden rounded-lg border border-border-light bg-background-subtle p-0';

const imageClass = 'size-full object-cover';

const placeholderClass =
  'flex size-20 flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-border-strong bg-background-subtle text-[10px] leading-3 text-foreground-disabled';

/**
 * 单张缩略图：本地已有 objectURL 就直接用（刚发出的那一轮），
 * 否则按 `imageId` 现取；过期 / 取不到都渲染占位，不留破图。
 */
export default defineComponent({
  name: 'AgentBubbleImage',
  props: {
    imageId: { type: String, default: '' },
    /** 刚发送那一轮的本地预览，优先于按 id 取图 */
    previewUrl: { type: String, default: '' },
    filename: { type: String, default: '' },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    expiresAt: { type: String, default: '' },
  },
  emits: ['preview', 'broken'],
  setup(props, { emit }) {
    /** 空串 = 还没取到；`__expired__` 用状态位单独表示，避免和「加载中」混淆 */
    const loading = ref(false);
    const failed = ref(false);
    const loadedUrl = ref('');

    const resolvedUrl = () => props.previewUrl || loadedUrl.value;

    const load = async () => {
      if (props.previewUrl) return;
      if (!props.imageId) {
        failed.value = true;
        return;
      }
      const cached = previewCache.get(props.imageId);
      if (cached) {
        loadedUrl.value = cached;
        return;
      }
      loading.value = true;
      failed.value = false;
      try {
        const result = await fetchAuthenticatedBlob(aiImageRawUrl(props.imageId));
        cacheSet(props.imageId, result.objectUrl);
        loadedUrl.value = result.objectUrl;
      } catch {
        failed.value = true;
        emit('broken', props.imageId);
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => [props.imageId, props.previewUrl],
      () => {
        failed.value = false;
        loadedUrl.value = '';
        // 过期图不发请求：省一次必然失败的往返，也避免控制台刷 1100
        if (isExpired(props.expiresAt)) {
          failed.value = true;
          return;
        }
        void load();
      },
      { immediate: true },
    );

    onBeforeUnmount(() => {
      // 缓存里的 URL 不在这里 revoke：其它消息可能仍在用
      loading.value = false;
    });

    const open = () => {
      const url = resolvedUrl();
      if (!url) return;
      emit('preview', {
        previewUrl: url,
        filename: props.filename || '参考图',
        width: props.width || undefined,
        height: props.height || undefined,
      });
    };

    return () => {
      const url = resolvedUrl();
      if (failed.value) {
        return (
          <span class={placeholderClass} title={props.filename || '参考图'}>
            <span>{isExpired(props.expiresAt) ? '已过期' : '不可用'}</span>
            {props.filename ? <span class="max-w-[68px] truncate">{props.filename}</span> : null}
          </span>
        );
      }
      if (loading.value || !url) {
        return (
          <span class={placeholderClass}>
            <span>加载中</span>
          </span>
        );
      }
      return (
        <button
          type="button"
          class={`${frameClass} cursor-zoom-in`}
          title={props.filename || '参考图'}
          aria-label={`放大查看 ${props.filename || '参考图'}`}
          onClick={open}
        >
          <img src={url} alt={props.filename || '参考图'} class={imageClass} />
        </button>
      );
    };
  },
});
