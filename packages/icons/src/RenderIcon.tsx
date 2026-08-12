import { defineComponent, h, PropType } from 'vue';
import { Icon } from '@iconify/vue';
import { ElIcon } from 'element-plus';
import { isIconifyName } from './utils';

/**
 * 统一图标渲染组件，支持三种输入：
 *
 * 1. Iconify 名称字符串 — "mdi:home"、"lucide:search"、"ep:edit"
 *    → 通过 @iconify/vue 的 <Icon> 组件动态渲染
 *
 * 2. Vue 组件引用（Lucide / Element Plus 等）
 *    → 通过 h(component) 渲染
 *
 * 均包裹 <ElIcon> 以保持与 Element Plus 一致的尺寸和颜色。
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
