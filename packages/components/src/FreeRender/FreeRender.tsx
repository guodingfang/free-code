import { defineComponent, PropType } from 'vue';
import type { ComItemType, ComponentType } from '@free-code/types';
import * as Components from '../index';
import { omit, pick } from 'lodash-es';

/**
 * 核心渲染引擎：递归渲染 elements 树
 * Editor 和 Renderer 共用
 */
export default defineComponent({
  props: {
    elements: { type: Array as PropType<ComItemType[]>, default: () => [] },
    elementsMap: { type: Object as PropType<Record<string, ComponentType>>, default: () => ({}) },
  },
  setup(props) {
    const renderElement = (elements: ComItemType[]) => {
      return elements.map((el) => {
        const Component: any = Components[el.type as keyof typeof Components];
        if (!Component) return null;
        const map = props.elementsMap[el.id];
        const children = el.elements?.length ? renderElement(el.elements) : null;
        return (
          <Component
            key={el.id}
            {...omit(el, ['elements'])}
            {...pick(map || {}, ['config'])}
            v-slots={{
              default: () => children,
            }}
          />
        );
      });
    };

    return () => <>{renderElement(props.elements)}</>;
  },
});
