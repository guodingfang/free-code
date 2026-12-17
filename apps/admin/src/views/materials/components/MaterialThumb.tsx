import { defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import Braces from '~icons/lucide/braces';
import FileText from '~icons/lucide/file-text';
import Image from '~icons/lucide/image';
import type { MaterialVO } from '@free-code/types';

/** 物料缩略图：图片 / 图标直接加载物料 URL（/materials/asset 免鉴权），其余用类型图标 */
export default defineComponent({
  name: 'MaterialThumb',
  props: {
    material: { type: Object as PropType<MaterialVO>, required: true },
    size: { type: Number, default: 44 },
  },
  setup(props) {
    const failed = ref(false);
    watch(
      () => props.material.url,
      () => {
        failed.value = false;
      },
    );

    const showImage = () =>
      Boolean(props.material.url) &&
      !failed.value &&
      (props.material.type === 'image' || props.material.type === 'icon');

    return () => (
      <span
        class="flex shrink-0 items-center justify-center overflow-hidden rounded-base border border-border-light bg-background-subtle text-foreground-secondary"
        style={{ width: `${props.size}px`, height: `${props.size}px` }}
      >
        {showImage() ? (
          <img
            src={props.material.url}
            alt={props.material.name}
            class="h-full w-full object-contain"
            loading="lazy"
            onError={() => {
              failed.value = true;
            }}
          />
        ) : props.material.type === 'json' ? (
          <Braces class="size-4" />
        ) : props.material.type === 'image' || props.material.type === 'icon' ? (
          <Image class="size-4" />
        ) : (
          <FileText class="size-4" />
        )}
      </span>
    );
  },
});
