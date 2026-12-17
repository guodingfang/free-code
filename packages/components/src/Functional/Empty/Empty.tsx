import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { isElementIconValue } from '@free-code/utils';
import { ElEmpty } from 'element-plus';
import { BaseComponent, ValueIcon } from '../../Abstract';

/** 空状态：EP ElEmpty 的薄封装，图片 / 尺寸留空时沿用 EP 内置插图与默认尺寸 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      const { description, image, imageSize } = (config?.props || {}) as Record<string, any>;
      const size = imageSize ? Number(imageSize) : undefined;
      const elementIcon = isElementIconValue(image);

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElEmpty
            description={description || undefined}
            image={elementIcon ? undefined : image || undefined}
            imageSize={size || undefined}
            v-slots={
              elementIcon
                ? {
                    image: () => <ValueIcon value={String(image)} width={size || 160} height={size || 160} />,
                  }
                : undefined
            }
          />
        </div>
      );
    };
  },
});
