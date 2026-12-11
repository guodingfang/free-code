import type { ComItemType } from '@free-code/types';
import * as Components from '../index';
import { omit, pick } from 'lodash-es';
import { usePageStore } from '@free-code/store';

export default (elements: ComItemType[]) => {
  const pageStore = usePageStore();

  const RenderElement = (elements: ComItemType[]) => {
    return elements.map((element) => {
      const elementMap = pageStore.elementsMap[element.id];
      // 与 FreeRender 同口径：结构节点可能只存 id，类型回落 elementsMap
      const elementType = element.type ?? elementMap?.type;
      const Component: any = Components[elementType as keyof typeof Components];

      return (
        <Component
          {...omit(element, ['elements'])}
          {...pick(elementMap, ['config'])}
          v-slots={{
            default: () => (element?.elements?.length ? RenderElement(element.elements || []) : null),
          }}
        />
      );
    });
  };
  return RenderElement(elements);
};
