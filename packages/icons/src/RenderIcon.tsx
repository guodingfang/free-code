import { defineComponent, h, PropType } from 'vue';
import { Icon } from '@iconify/vue';
import { ElIcon } from 'element-plus';
import { isIconifyName } from './utils';

/**
 * 统一图标渲染：Iconify 名（"mdi:home"）走 @iconify/vue，Vue 组件引用走 h(component)；
 * 均包 <ElIcon> 以对齐 EP 尺寸与颜色。
 */
export const RenderIcon = defineComponent({
  props: {
    icon: {
      type: [String, Object, Function] as PropType<string | any>,
      required: true,
    },
    size: {
      type: [String, Number],
      default: '1em',
    },
  },
  setup(props) {
    return () => (
      <ElIcon size={props.size}>
        {isIconifyName(props.icon) ? <Icon icon={props.icon as string} /> : h(props.icon)}
      </ElIcon>
    );
  },
});
