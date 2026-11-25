import { defineComponent, PropType } from 'vue';
import { Dialog } from '@free-code/ui';
import { hintClass } from './styles';

export interface PreviewableImage {
  /** 稳定 key：objectURL 或 imageId */
  previewUrl: string;
  filename: string;
  width?: number;
  height?: number;
}

/**
 * 参考图放大预览。缩略图只有 64px，截图里的字完全看不清 ——
 * 用户要确认「模型看到的是不是这张、这个版本」，必须能放大。
 */
export default defineComponent({
  name: 'AgentImagePreview',
  props: {
    /** 传 null 关闭 */
    image: { type: Object as PropType<PreviewableImage | null>, default: null },
  },
  emits: ['close'],
  setup(props, { emit }) {
    return () => (
      <Dialog
        modelValue={Boolean(props.image)}
        title={props.image?.filename || '参考图'}
        width="min(1080px, 92vw)"
        contentHeight="78vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => {
          if (!value) emit('close');
        }}
      >
        {{
          default: () =>
            props.image?.previewUrl ? (
              <div class="flex h-full min-h-0 flex-col gap-2">
                <div class="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-base border border-border-light bg-background-subtle/40 p-2">
                  <img
                    src={props.image.previewUrl}
                    alt={props.image.filename}
                    class="max-h-full max-w-full object-contain"
                  />
                </div>
                {props.image.width && props.image.height ? (
                  <span class={hintClass}>
                    {props.image.width}×{props.image.height} · 该图只给模型参考，不会写进页面
                  </span>
                ) : null}
              </div>
            ) : null,
        }}
      </Dialog>
    );
  },
});
