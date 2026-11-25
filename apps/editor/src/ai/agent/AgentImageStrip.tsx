import { defineComponent, PropType, ref } from 'vue';
import { ImagePlus, X } from '@free-code/icons';
import { AI_IMAGE_ACCEPT, AI_IMAGE_MAX_COUNT } from '@/api/modules/aiImage';
import { cn } from '@/utils/cn';
import { metaClass } from './styles';
import type { AgentAttachedImage } from './useAgentImages';

const stripClass = 'flex flex-wrap items-center gap-2';

/** 外层不裁剪：删除按钮要压在角上、露出一半，否则会被 overflow-hidden 切掉 */
const thumbClass = 'group relative shrink-0';

const thumbFrameClass =
  'block size-16 overflow-hidden rounded-lg border border-border-light bg-background-subtle transition-colors group-hover:border-primary/50';

const thumbImageClass = 'size-full object-cover';

const thumbFallbackClass = 'flex size-full items-center justify-center text-[11px] text-foreground-disabled';

const thumbOpenClass = 'block size-full cursor-zoom-in border-0 bg-transparent p-0';

// 常驻可见 + 20px 热区 + 白描边：之前是 16px、只在 hover 时出现，等于藏起来了
const removeButtonClass =
  'absolute -right-1.5 -top-1.5 z-10 flex size-5 cursor-pointer items-center justify-center rounded-full border-0 bg-foreground text-background shadow-token-sm ring-2 ring-background transition-colors hover:bg-danger hover:text-primary-foreground';

const addButtonClass = cn(
  'flex size-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong bg-transparent text-[11px] text-foreground-secondary transition-colors',
  'hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-50',
);

/**
 * 参考图条：缩略图用 blob 取（网关只认 Authorization 头，`<img src>` 会拿到 JSON），
 * 取不到就标「已失效」并允许一键摘掉。
 */
export default defineComponent({
  name: 'AgentImageStrip',
  props: {
    images: { type: Array as PropType<AgentAttachedImage[]>, default: () => [] },
    uploading: { type: Boolean, default: false },
    /** 会话执行中不允许改附件，否则本轮提交的与界面显示的不一致 */
    disabled: { type: Boolean, default: false },
  },
  emits: ['add', 'remove', 'preview'],
  setup(props, { emit }) {
    const inputRef = ref<HTMLInputElement>();

    const pick = () => {
      if (props.disabled || props.uploading) return;
      inputRef.value?.click();
    };

    const handleFiles = (event: Event) => {
      const input = event.target as HTMLInputElement;
      const files = Array.from(input.files ?? []);
      input.value = '';
      if (files.length) emit('add', files);
    };

    return () => (
      <div class={stripClass}>
        {props.images.map((image) => (
          <div key={image.imageId} class={thumbClass} title={`${image.filename} · ${image.width}×${image.height}`}>
            <span class={thumbFrameClass}>
              {image.previewUrl ? (
                // 64px 的缩略图看不清截图内容，点开大图才能确认模型拿到的是哪一张
                <button
                  type="button"
                  class={thumbOpenClass}
                  aria-label={`放大查看 ${image.filename}`}
                  onClick={() => emit('preview', image)}
                >
                  <img src={image.previewUrl} alt={image.filename} class={thumbImageClass} />
                </button>
              ) : (
                <span class={thumbFallbackClass}>已失效</span>
              )}
            </span>
            {props.disabled ? null : (
              <button
                type="button"
                class={removeButtonClass}
                aria-label={`移除 ${image.filename}`}
                onClick={() => emit('remove', image.imageId)}
              >
                <X size={12} strokeWidth={3} />
              </button>
            )}
          </div>
        ))}

        {props.images.length < AI_IMAGE_MAX_COUNT ? (
          <button
            type="button"
            class={addButtonClass}
            disabled={props.disabled || props.uploading}
            title="传截图给 AI 参考（PNG / JPEG，单张 ≤4MB）"
            onClick={pick}
          >
            <ImagePlus size={16} />
            {props.uploading ? '上传中' : '加图片'}
          </button>
        ) : null}

        <input ref={inputRef} type="file" accept={AI_IMAGE_ACCEPT} multiple class="hidden" onChange={handleFiles} />

        {props.images.length ? (
          <span class={cn(metaClass, 'min-w-0')}>{props.images.length} 张参考图 · 仅给模型看，不写进页面</span>
        ) : null}
      </div>
    );
  },
});
