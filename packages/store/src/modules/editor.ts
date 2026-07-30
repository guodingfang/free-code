import { defineStore } from 'pinia';
import { ComItemType, ComponentType } from '@free-code/types';
import { usePageStore } from './page';
import { pick, cloneDeep } from 'lodash';
import { createId } from '@free-code/utils';
import type { CSSProperties } from 'vue';
import { findNodeById, removeNodeFromTree, insertAfter, swapSibling, collectDescendantIds } from './editor/treeUtils';
import { cloneElementTree, writeAllToMap } from './editor/cloneUtils';

export interface EditorState {
  selectedElement: { type: string; id: string } | null;
  isUpdateToolbar: boolean;
  isUpdateProps: boolean;
}

export const useEditorStore = defineStore('editor', {
  state: (): EditorState => {
    return {
      selectedElement: null,
      isUpdateToolbar: false,
      isUpdateProps: false,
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

    // ========== 添加 ==========

    addElement(element: ComponentType) {
      const pageStore = usePageStore();
      pageStore.elements.push(element);
      const childElement = cloneDeep({ ...element });
      pageStore.elementsMap[element.id] = childElement;
      element.elements?.forEach((item) => {
        pageStore.elementsMap[item.id] = item;
      });
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    addChildElements(element: ComponentType) {
      const pageStore = usePageStore();
      const deepFind = (list: ComItemType[]) => {
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (item.id == element.parentId) {
            if (!item.elements) item.elements = [];
            item.elements.push({ ...pick(element, ['id', 'parentId', 'type', 'name']), elements: [] });
            const childElement = cloneDeep({ ...element });
            if (element.config?.props?.formItem) {
              childElement.config.props.formItem.name = createId(element.type, 6);
            }
            pageStore.elementsMap[element.id] = childElement;
            const parentMap = pageStore.elementsMap[element.parentId as string];
            if (parentMap) {
              if (!parentMap.elements) parentMap.elements = [];
              parentMap.elements.push(childElement);
            }
            element.elements?.forEach((item) => {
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

    // ========== 编辑 ==========

    editElementInfo({ id, key, value }: { id: string; key: string; value: any }) {
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[id];
      if (item) item.config.props[`${key}`] = value;
    },

    editElementProps<T>(props: T) {
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        if (item) item.config.props = props;
        this.isUpdateProps = !this.isUpdateProps;
      }
    },

    editElementStyle({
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
        if (item) {
          item.config.scopeCss = scopeCss;
          item.config.scopeStyle = scopeStyle;
          item.config.style = style;
        }
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    // ========== 删除 ==========

    removeElement(elementId: string) {
      const pageStore = usePageStore();
      const idsToRemove = collectDescendantIds(pageStore.elementsMap, elementId);
      idsToRemove.forEach((id) => delete pageStore.elementsMap[id]);
      pageStore.elements = removeNodeFromTree(pageStore.elements, elementId);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    // ========== 移动 ==========

    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner') {
      const pageStore = usePageStore();
      if (draggingId === targetId) return;

      // 从树中摘出拖拽节点
      let removedNode: ComItemType | null = null;
      const removeFromTree = (list: ComItemType[]): ComItemType[] => {
        return list.filter((item) => {
          if (item.id === draggingId) {
            removedNode = { ...item, elements: [...(item.elements || [])] };
            return false;
          }
          if (item.elements?.length) {
            item.elements = removeFromTree(item.elements);
          }
          return true;
        });
      };
      pageStore.elements = removeFromTree(pageStore.elements);
      if (!removedNode) return;

      // 插入到目标位置
      const insertAtPosition = (list: ComItemType[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === targetId) {
            const parentId = dropType === 'inner' ? targetId : list[i].parentId;
            const newNode: ComItemType = { ...removedNode!, parentId };

            if (dropType === 'before') list.splice(i, 0, newNode);
            else if (dropType === 'after') list.splice(i + 1, 0, newNode);
            else {
              if (!list[i].elements) list[i].elements = [];
              list[i].elements.push(newNode);
            }

            const mapItem = pageStore.elementsMap[draggingId];
            if (mapItem) mapItem.parentId = parentId;
            return true;
          }
          if (list[i].elements?.length && insertAtPosition(list[i].elements)) {
            return true;
          }
        }
        return false;
      };

      if (insertAtPosition(pageStore.elements)) {
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    moveElement(direction: -1 | 1) {
      const pageStore = usePageStore();
      if (!this.selectedElement) return;
      if (swapSibling(pageStore.elements, this.selectedElement.id, direction)) {
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    // ========== 复制 ==========

    copyElement() {
      const pageStore = usePageStore();
      if (!this.selectedElement) return;
      const sourceId = this.selectedElement.id;

      const sourceTreeNode = findNodeById(pageStore.elements, sourceId);
      if (!sourceTreeNode) return;

      const { tree: newTreeNode, component: rootClone } = cloneElementTree(
        sourceTreeNode,
        pageStore.elementsMap,
      );

      if (insertAfter(pageStore.elements, sourceId, newTreeNode)) {
        writeAllToMap(rootClone, pageStore.elementsMap);
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
  },
});
