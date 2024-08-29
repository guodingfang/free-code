import { defineStore } from 'pinia';
import { ComponentType } from '@/packages/types';
import { usePageStore } from './page';
import { cloneDeep } from 'lodash';
import { createId } from '@/utils/util';
import type { CSSProperties } from 'vue';

export interface EditorState {
  selectedElement: { type: string; id: string } | null;
  isUpdateToolbar: boolean;
}

export const useEditorStore = defineStore('editor', {
  state: (): EditorState => {
    return {
      selectedElement: null,
      isUpdateToolbar: false,
    };
  },
  getters: {
    selectElementMap: (state): ComponentType | null => {
      const pageStore = usePageStore();
      if (state.selectedElement) {
        return pageStore.elementsMap[state.selectedElement.id] || null;
      }
      return null;
    },
  },
  actions: {
    setSelectedElement(element: any) {
      this.selectedElement = element;
    },
    addElement(element: ComponentType) {
      const pageStore = usePageStore();
      pageStore.elements.push(element);
      const childElement = cloneDeep({
        ...element,
        remoteUrl: element.remoteUrl,
        remoteConfigUrl: element.remoteConfigUrl,
        remoteCssUrl: element.remoteCssUrl,
      });
      // 添加当前组件对象 & 子组件
      pageStore.elementsMap[element.id] = childElement;
      element.elements?.map((item) => {
        pageStore.elementsMap[item.id] = item;
      });
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },
    addChildElements(element: ComponentType) {
      const pageStore = usePageStore();
      const deepFind = (list: ComponentType[]) => {
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          // 根据parentId先找到当前组件的父组件
          if (item.id == element.parentId) {
            if (!item.elements) {
              item.elements = [];
            }
            item.elements.push(element);
            const childElement = cloneDeep({
              ...element,
              remoteUrl: element.remoteUrl,
              remoteConfigUrl: element.remoteConfigUrl,
              remoteCssUrl: element.remoteCssUrl,
            });
            if (element.config?.props?.formItem) {
              childElement.config.props.formItem.name = createId(element.type, 6);
            }
            // 添加当前组件对象
            pageStore.elementsMap[element.id] = childElement;
            // 添加子组件对象
            element.elements?.map((item) => {
              pageStore.elementsMap[item.id] = item;
            });
            break;
          } else if (item.elements?.length) {
            deepFind(item.elements);
          }
        }
        return list;
      };
      pageStore.elements = deepFind(pageStore.elements);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },
    editElement({
      scopeCss,
      scopeStyle,
      style,
    }: {
      scopeCss: string;
      scopeStyle: CSSProperties;
      style: CSSProperties;
    }) {
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        item.config.scopeCss = scopeCss;
        item.config.scopeStyle = scopeStyle;
        item.config.style = style;
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
  },
});
