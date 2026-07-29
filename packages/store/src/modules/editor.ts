import { defineStore } from 'pinia';
import { ComItemType, ComponentType } from '@free-code/types';
import { usePageStore } from './page';
import { pick, cloneDeep } from 'lodash';
import { createId } from '@free-code/utils';
import { toRaw } from 'vue';
import type { CSSProperties } from 'vue';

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
      const deepFind = (list: ComItemType[]) => {
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          // 根据parentId先找到当前组件的父组件
          if (item.id == element.parentId) {
            if (!item.elements) {
              item.elements = [];
            }
            item.elements.push({ ...pick(element, ['id', 'parentId', 'type', 'name']), elements: [] });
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
    editElementInfo({ id, key, value }: { id: string; key: string; value: any }) {
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[id];
      item.config.props[`${key}`] = value;
    },
    editElementProps<T>(props: T) {
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        item.config.props = props;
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
        item.config.scopeCss = scopeCss;
        item.config.scopeStyle = scopeStyle;
        item.config.style = style;
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
    /** 递归删除元素树节点及其所有子元素 */
    removeElement(elementId: string) {
      const pageStore = usePageStore();
      // 从 elementsMap 中递归收集并移除
      const collectIds = (id: string): string[] => {
        const item = pageStore.elementsMap[id];
        if (!item) return [id];
        const childIds =
          item.elements?.flatMap((child: ComItemType) => collectIds(child.id)) ?? [];
        return [id, ...childIds];
      };
      const idsToRemove = collectIds(elementId);
      idsToRemove.forEach((id) => {
        delete pageStore.elementsMap[id];
      });

      // 从 elements 树中移除
      const removeFromTree = (list: ComItemType[]): ComItemType[] => {
        return list.filter((item) => {
          if (item.id === elementId) return false;
          if (item.elements?.length) {
            item.elements = removeFromTree(item.elements);
          }
          return true;
        });
      };
      pageStore.elements = removeFromTree(pageStore.elements);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },
    /** 树节点拖拽排序/变更父子关系 */
    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner') {
      const pageStore = usePageStore();
      if (draggingId === targetId) return;

      // 1. 从树中摘出拖拽节点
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

      // 2. 插入到目标位置
      const insertAtPosition = (list: ComItemType[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === targetId) {
            const parentId = dropType === 'inner' ? targetId : list[i].parentId;
            const newNode: ComItemType = {
              ...removedNode!,
              parentId,
            };

            if (dropType === 'before') {
              list.splice(i, 0, newNode);
            } else if (dropType === 'after') {
              list.splice(i + 1, 0, newNode);
            } else if (dropType === 'inner') {
              if (!list[i].elements) list[i].elements = [];
              list[i].elements.push(newNode);
            }

            // 同步 elementsMap 中的 parentId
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
    /** 上移/下移：direction = -1 上移, 1 下移 */
    moveElement(direction: -1 | 1) {
      const pageStore = usePageStore();
      if (!this.selectedElement) return;
      const targetId = this.selectedElement.id;

      const swapInTree = (list: ComItemType[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === targetId) {
            const swapIndex = i + direction;
            if (swapIndex < 0 || swapIndex >= list.length) return false;
            const item = list.splice(i, 1)[0];
            list.splice(swapIndex, 0, item);
            return true;
          }
          if (list[i].elements?.length && swapInTree(list[i].elements)) {
            return true;
          }
        }
        return false;
      };

      if (swapInTree(pageStore.elements)) {
        // 触发根数组响应式更新
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
    /** 复制元素并插入到原元素之后 */
    copyElement() {
      const pageStore = usePageStore();
      if (!this.selectedElement) return;
      const sourceId = this.selectedElement.id;
      const sourceMap = pageStore.elementsMap[sourceId];
      if (!sourceMap) return;
      // toRaw 剥离 Vue reactive Proxy，避免 cloneDeep 克隆引用类型时共享引用
      const rawSource = toRaw(sourceMap);

      const newId = rawSource.type ? createId(rawSource.type) : createId('Copy');
      const clone = cloneDeep({
        ...rawSource,
        id: newId,
        name: `${rawSource.name}_copy`,
      });
      // 为表单组件生成新的 formItem name
      if (clone.config?.props?.formItem) {
        clone.config.props.formItem.name = createId(rawSource.type, 6);
      }

      // 在 elements 树中原元素之后插入
      const insertInTree = (list: ComItemType[]): boolean => {
        for (let i = 0; i < list.length; i++) {
          if (list[i].id === sourceId) {
            const newNode: ComItemType = {
              id: newId,
              type: clone.type,
              name: clone.name,
              parentId: list[i].parentId,
              elements: [],
            };
            list.splice(i + 1, 0, newNode);
            return true;
          }
          if (list[i].elements?.length && insertInTree(list[i].elements)) {
            return true;
          }
        }
        return false;
      };

      if (insertInTree(pageStore.elements)) {
        // 先写入 elementsMap（设置新 key 触发响应式）
        pageStore.elementsMap[newId] = clone;
        // 触发根数组响应式更新
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },
  },
});
