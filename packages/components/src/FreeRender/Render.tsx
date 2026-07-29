import type { ComItemType } from '@free-code/types';
import * as Components from '../index';
import { omit, pick } from 'lodash';
import { usePageStore } from '@free-code/store';

export default (elements: ComItemType[]) => {
  const pageStore = usePageStore();

  const RenderElement = (elements: ComItemType[]) => {
    return elements.map((element) => {
      const Component: any = Components[element.type as keyof typeof Components];
      const elementMap = pageStore.elementsMap[element.id];

      return (
        <Component
          {...omit(element, ['elements'])}
          {...pick(elementMap, ['config'])}
          v-slots={{
            default: () =>
              element?.elements?.length ? RenderElement(element.elements || []) : null,
          }}
        />
      );
    });
  };
  return RenderElement(elements);
};
