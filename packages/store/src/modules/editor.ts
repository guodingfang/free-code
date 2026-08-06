import { defineStore } from 'pinia';
import { ComItemType, ComponentType } from '@free-code/types';
import { usePageStore } from './page';
import { pick, cloneDeep } from 'lodash-es';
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

    addChildElements(element: ComponentType & { targetSlot?: string }) {
      const pageStore = usePageStore();
      const { targetSlot = 'default' } = element;

      const deepFind = (list: ComItemType[]) => {
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (item.id == element.parentId) {
            const newNode = { ...pick(element, ['id', 'parentId', 'type', 'name']), elements: [] };
            // ========== default 插槽：直接用 elements ==========
            if (targetSlot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(newNode);
            }
            // ========== 非 default 插槽：用 slots 字段 ==========
            else {
              if (!item.slots) item.slots = [];
              let slotItems = item.slots.find((s) => s.name === targetSlot);
              if (!slotItems) {
                slotItems = { name: targetSlot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(newNode);
            }
            const childElement = cloneDeep({ ...element });
            if (element.config?.props?.formItem) {
              childElement.config.props.formItem.name = createId(element.type, 6);
            }
            pageStore.elementsMap[element.id] = childElement;
            const parentMap = pageStore.elementsMap[element.parentId as string];
            if (parentMap) {
              if (targetSlot === 'default') {
                if (!parentMap.elements) parentMap.elements = [];
                parentMap.elements.push(childElement);
              } else {
                if (!parentMap.slots) parentMap.slots = [];
                let slotItems = parentMap.slots.find((s) => s.name === targetSlot);
                if (!slotItems) {
                  slotItems = { name: targetSlot, elements: [] };
                  parentMap.slots.push(slotItems);
                }
                slotItems.elements.push(childElement);
              }
            }
            element.elements?.forEach((item) => {
              pageStore.elementsMap[item.id] = item;
            });
            break;
          } else if (item.elements?.length) {
            deepFind(item.elements);
          } else if (item.slots) {
            item.slots.forEach((s) => {
              if (s.elements?.length) deepFind(s.elements);
            });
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

    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner', targetSlot?: string) {
      const pageStore = usePageStore();
      if (draggingId === targetId) return;

      // 从树中摘出拖拽节点（同时搜索 elements 和 slots）
      let removedNode: ComItemType | null = null;
      const removeFromTree = (list: ComItemType[]): ComItemType[] => {
        return list.filter((item) => {
          if (item.id === draggingId) {
            removedNode = { ...item, elements: [...(item.elements || [])], slots: item.slots ? [...item.slots] : undefined };
            return false;
          }
          if (item.elements?.length) {
            item.elements = removeFromTree(item.elements);
          }
          if (item.slots) {
            item.slots.forEach((slot) => {
              if (slot.elements?.length) {
                slot.elements = removeFromTree(slot.elements);
              }
            });
            // 清理空 entry
            item.slots = item.slots.filter((s) => s.elements.length > 0);
            if (item.slots.length === 0) delete item.slots;
          }
          return true;
        });
      };
      pageStore.elements = removeFromTree(pageStore.elements);
      if (!removedNode) return;

      // 插入到目标位置（同时搜索 elements 和 slots）
      const insertAtPosition = (list: ComItemType[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === targetId) {
            if (dropType === 'inner') {
              const slotName = targetSlot || 'default';
              if (slotName === 'default') {
                if (!list[i].elements) list[i].elements = [];
                list[i].elements.push({ ...removedNode!, parentId: targetId });
              } else {
                if (!list[i].slots) list[i].slots = [];
                let slotItems = list[i].slots.find((s) => s.name === slotName);
                if (!slotItems) {
                  slotItems = { name: slotName, elements: [] };
                  list[i].slots.push(slotItems);
                }
                slotItems.elements.push({ ...removedNode!, parentId: targetId });
              }
            } else {
              const newNode: ComItemType = { ...removedNode!, parentId: list[i].parentId };
              if (dropType === 'before') list.splice(i, 0, newNode);
              else list.splice(i + 1, 0, newNode);
            }

            const mapItem = pageStore.elementsMap[draggingId];
            if (mapItem) mapItem.parentId = dropType === 'inner' ? targetId : list[i].parentId;
            return true;
          }
          if (list[i].elements?.length && insertAtPosition(list[i].elements)) {
            return true;
          }
          if (list[i].slots) {
            for (const slot of list[i].slots) {
              if (slot.elements?.length && insertAtPosition(slot.elements)) {
                return true;
              }
            }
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

      const { tree: newTreeNode, component: rootClone } = cloneElementTree(sourceTreeNode, pageStore.elementsMap);

      if (insertAfter(pageStore.elements, sourceId, newTreeNode)) {
        writeAllToMap(rootClone, pageStore.elementsMap);
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
  },
});
