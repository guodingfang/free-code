import { defineStore } from 'pinia';
import { ComItemType, ComponentType, ApiDefinition, ApiTransform } from '@free-code/types';
import { usePageStore } from './page';
import { useDataStore } from './data';
import { pick, cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import type { CSSProperties } from 'vue';
import { findNodeById, removeNodeFromTree, insertAfter, swapSibling, collectDescendantIds } from './editor/treeUtils';
import { cloneElementTree, writeAllToMap } from './editor/cloneUtils';

export interface HistorySnapshot {
  label: string;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentType>;
  apis: Record<string, ApiDefinition>;
}

export interface EditorState {
  selectedElement: { type: string; id: string } | null;
  isUpdateToolbar: boolean;
  isUpdateProps: boolean;
  isPreview: boolean;
  _historyPast: HistorySnapshot[];
  _historyFuture: HistorySnapshot[];
  _undoing: boolean;
}

export const useEditorStore = defineStore('editor', {
  state: (): EditorState => {
    return {
      selectedElement: null,
      isUpdateToolbar: false,
      isUpdateProps: false,
      isPreview: false,
      _historyPast: [],
      _historyFuture: [],
      _undoing: false,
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

    togglePreview() {
      this.isPreview = !this.isPreview;
    },

    // ========== History（撤销/重做） ==========

    _captureHistory(label: string = '操作') {
      if (this._undoing) return;
      const pageStore = usePageStore();
      this._historyPast.push({
        label,
        elements: cloneDeep(pageStore.elements),
        elementsMap: cloneDeep(pageStore.elementsMap),
        apis: cloneDeep(pageStore.apis || {}),
      });
      if (this._historyPast.length > 50) this._historyPast.shift();
      this._historyFuture = [];
    },

    undo() {
      const pageStore = usePageStore();
      if (!this._historyPast.length) return;
      this._undoing = true;
      this._historyFuture.push({
        label: this._historyPast[this._historyPast.length - 1].label,
        elements: cloneDeep(pageStore.elements),
        elementsMap: cloneDeep(pageStore.elementsMap),
        apis: cloneDeep(pageStore.apis || {}),
      });
      const snapshot = this._historyPast.pop()!;
      pageStore.elements = snapshot.elements;
      pageStore.elementsMap = snapshot.elementsMap;
      pageStore.apis = snapshot.apis;
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
    },

    redo() {
      const pageStore = usePageStore();
      if (!this._historyFuture.length) return;
      this._undoing = true;
      this._historyPast.push({
        label: this._historyFuture[this._historyFuture.length - 1].label,
        elements: cloneDeep(pageStore.elements),
        elementsMap: cloneDeep(pageStore.elementsMap),
        apis: cloneDeep(pageStore.apis || {}),
      });
      const snapshot = this._historyFuture.pop()!;
      pageStore.elements = snapshot.elements;
      pageStore.elementsMap = snapshot.elementsMap;
      pageStore.apis = snapshot.apis;
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
    },

    jumpToHistory(index: number) {
      // index 是 _historyPast 中的位置，跳到该状态后删除该位置之后的所有记录
      const pageStore = usePageStore();
      if (index < 0 || index >= this._historyPast.length) return;
      this._undoing = true;
      // 当前状态 + index 之后的记录移到 future
      const removed = this._historyPast.splice(index + 1);
      this._historyFuture = [
        {
          label: '当前状态',
          elements: cloneDeep(pageStore.elements),
          elementsMap: cloneDeep(pageStore.elementsMap),
          apis: cloneDeep(pageStore.apis || {}),
        },
        ...removed,
        ...this._historyFuture,
      ];
      const snapshot = this._historyPast[this._historyPast.length - 1];
      pageStore.elements = snapshot.elements;
      pageStore.elementsMap = snapshot.elementsMap;
      pageStore.apis = snapshot.apis;
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
    },

    // ========== 添加 ==========

    addElement(element: ComponentType) {
      // ========== 同步 config.style → config.scopeStyle ==========
      if (element.config) {
        element.config.scopeStyle = { ...element.config.scopeStyle, ...element.config.style };
      }

      this._captureHistory(`添加 ${element.name || element.type}`);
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
      this._captureHistory(`添加 ${element.name || element.type}`);
      const pageStore = usePageStore();
      const { targetSlot = 'default' } = element;

      const deepFind = (list: ComItemType[]) => {
        for (let index = 0; index < list.length; index++) {
          const item = list[index];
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
              let slotItems = item.slots.find((slot) => slot.name === targetSlot);
              if (!slotItems) {
                slotItems = { name: targetSlot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(newNode);
            }
            const childElement = cloneDeep({ ...element });
            // ========== 同步 config.style → config.scopeStyle ==========
            if (childElement.config) {
              childElement.config.scopeStyle = { ...childElement.config.scopeStyle, ...childElement.config.style };
            }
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
                let slotItems = parentMap.slots.find((slot) => slot.name === targetSlot);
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
            item.slots.forEach((slot) => {
              if (slot.elements?.length) deepFind(slot.elements);
            });
          }
        }
        return list;
      };
      pageStore.elements = deepFind(pageStore.elements);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    /**
     * 通用子树插入（组合组件拖入用）：tree 为待插入的轻量树数组（通常只含 1 个 Composite wrapper），
     * component 为其完整结构（含子树，writeAllToMap 递归写 elementsMap）。无 parentId → 根级。
     * 与 addChildElements 同构：deepFind 定位 + 历史快照 + isUpdateToolbar。
     */
    addSubTree({
      parentId,
      targetSlot,
      tree,
      component,
    }: {
      parentId?: string;
      targetSlot?: string;
      tree: ComItemType[];
      component: ComponentType;
    }) {
      this._captureHistory(`添加 ${component.name || component.type}`);
      const pageStore = usePageStore();
      const slot = targetSlot || 'default';

      // ===== 根级插入（无 parentId，如 RootDropZone 拖入）=====
      if (!parentId) {
        pageStore.elements.push(...tree);
        writeAllToMap(component, pageStore.elementsMap);
        this.isUpdateToolbar = !this.isUpdateToolbar;
        return;
      }

      const deepFind = (list: ComItemType[]) => {
        for (let index = 0; index < list.length; index++) {
          const item = list[index];
          if (item.id == parentId) {
            // ========== default 插槽：直接用 elements ==========
            if (slot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(...tree);
            }
            // ========== 非 default 插槽：用 slots 字段 ==========
            else {
              if (!item.slots) item.slots = [];
              let slotItems = item.slots.find((slotItem) => slotItem.name === slot);
              if (!slotItems) {
                slotItems = { name: slot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(...tree);
            }
            writeAllToMap(component, pageStore.elementsMap);
            break;
          } else if (item.elements?.length) {
            deepFind(item.elements);
          } else if (item.slots) {
            item.slots.forEach((slotItem) => {
              if (slotItem.elements?.length) deepFind(slotItem.elements);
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
      this._captureHistory('修改属性');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[id];
      if (item) item.config.props[`${key}`] = value;
    },

    editElementProps<T>(props: T) {
      this._captureHistory('修改属性');
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        if (item) item.config.props = props;
        this.isUpdateProps = !this.isUpdateProps;
      }
    },

    editElementApi(apiRef: {
      apiId: string | null;
      sourceField: string;
      transforms?: ApiTransform[];
      dictType?: string;
    }) {
      this._captureHistory('配置数据源');
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        if (item) item.config.api = apiRef;
        this.isUpdateToolbar = !this.isUpdateToolbar;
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
      this._captureHistory('删除组件');
      const pageStore = usePageStore();
      const idsToRemove = collectDescendantIds(pageStore.elementsMap, elementId);
      idsToRemove.forEach((id) => delete pageStore.elementsMap[id]);
      pageStore.elements = removeNodeFromTree(pageStore.elements, elementId);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    // ========== 移动 ==========

    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner', targetSlot?: string) {
      this._captureHistory('移动组件');
      const pageStore = usePageStore();
      if (draggingId === targetId) return;

      // 从树中摘出拖拽节点（同时搜索 elements 和 slots）
      let removedNode: ComItemType | null = null;
      const removeFromTree = (list: ComItemType[]): ComItemType[] => {
        return list.filter((item) => {
          if (item.id === draggingId) {
            removedNode = {
              ...item,
              elements: [...(item.elements || [])],
              slots: item.slots ? [...item.slots] : undefined,
            };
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
            item.slots = item.slots.filter((slot) => slot.elements.length > 0);
            if (item.slots.length === 0) delete item.slots;
          }
          return true;
        });
      };
      pageStore.elements = removeFromTree(pageStore.elements);
      if (!removedNode) return;

      // 插入到目标位置（同时搜索 elements 和 slots）
      const insertAtPosition = (list: ComItemType[]): boolean => {
        for (let index = 0; index < list.length; index++) {
          if (list[index].id === targetId) {
            if (dropType === 'inner') {
              const slotName = targetSlot || 'default';
              if (slotName === 'default') {
                if (!list[index].elements) list[index].elements = [];
                list[index].elements.push({ ...removedNode!, parentId: targetId });
              } else {
                const item = list[index];
                if (!item.slots) item.slots = [];
                let slotItems = item.slots.find((slot) => slot.name === slotName);
                if (!slotItems) {
                  slotItems = { name: slotName, elements: [] };
                  item.slots.push(slotItems);
                }
                slotItems.elements.push({ ...removedNode!, parentId: targetId });
              }
            } else {
              const newNode: ComItemType = { ...removedNode!, parentId: list[index].parentId };
              if (dropType === 'before') list.splice(index, 0, newNode);
              else list.splice(index + 1, 0, newNode);
            }

            const mapItem = pageStore.elementsMap[draggingId];
            if (mapItem) mapItem.parentId = dropType === 'inner' ? targetId : list[index].parentId;
            return true;
          }
          if (list[index].elements?.length && insertAtPosition(list[index].elements)) {
            return true;
          }
          const slots = list[index].slots;
          if (slots) {
            for (const slot of slots) {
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
      this._captureHistory('移动组件');
      const pageStore = usePageStore();
      if (!this.selectedElement) return;
      if (swapSibling(pageStore.elements, this.selectedElement.id, direction)) {
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    // ========== 复制 ==========

    copyElement() {
      this._captureHistory('复制组件');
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
