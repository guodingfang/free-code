import { defineStore } from 'pinia';
import {
  ComItemType,
  ComponentEntryType,
  ComponentType,
  ApiDefinition,
  ApiTransform,
  type Action,
  type EffectConfig,
} from '@free-code/types';
import { usePageStore } from './page';
import { useDataStore } from './data';
import { cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import type { CSSProperties } from 'vue';
import { findNodeById, removeNodeFromTree, insertAfter, swapSibling, collectDescendantIds } from './editor/treeUtils';
import { cloneElementTree, writeEntryTree, toEntry, toLightTree } from './editor/cloneUtils';
import { applyCopyValue, canApplyCopyValue, type CopyValueChange } from './editor/copyValues';

export interface HistorySnapshot {
  label: string;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  apis: Record<string, ApiDefinition>;
}

/** AI 应用的页面结构：结构 + 扁平数据 + 需要新增的接口定义（接口只增不改） */
export interface ApplyPageSchemaPayload {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  apis?: Record<string, ApiDefinition>;
  /** 局部应用时保留选中元素（整页应用一律清空） */
  keepSelection?: boolean;
}

export interface EditorState {
  selectedElement: { type: string; id: string } | null;
  isUpdateToolbar: boolean;
  isUpdateProps: boolean;
  isPreview: boolean;
  /** 左侧面板是否展开（Header 统计入口与编辑器页面共用，跨组件保持同步） */
  leftPanelOpen: boolean;
  /** AI 助手弹框是否打开（顶栏入口与画布浮动工具条共用，跨组件保持同步） */
  aiAssistantOpen: boolean;
  /** 左侧面板当前 Tab（取值见 apps/editor/src/config/leftPanel.ts 的 LEFT_PANEL_TABS） */
  leftPanelTab: string;
  /**
   * 页面结构的「代」计数：AI 应用 / 撤销 / 重做 / 历史跳转 +1。
   * 依赖整棵树的旁路面板按它刷新，不必深度 watch。
   */
  schemaRevision: number;
  /**
   * 画布挂载版本：自检开始 / 结束各 +1，让 EditorFreeRender 整体重挂载。
   */
  runtimeSelfCheckRevision: number;
  /** 自检进行中：画布遮罩、快捷键与编辑器交互都要让路 */
  runtimeSelfCheckRunning: boolean;
  /** 自检进度（autoLoad 阶段是已结束的数据源数，event 阶段是已演练的事件数） */
  runtimeSelfCheckProgress: { finished: number; total: number; phase: 'autoLoad' | 'event' };
  /**
   * 大纲点节点后请求画布把该组件带到视口中央。
   * revision 自增：同一组件连点两次也要重新定位，画布只看最新一次。
   */
  revealRequest: { elementId: string; revision: number } | null;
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
      leftPanelOpen: true,
      leftPanelTab: '1',
      aiAssistantOpen: false,
      schemaRevision: 0,
      runtimeSelfCheckRevision: 0,
      runtimeSelfCheckRunning: false,
      runtimeSelfCheckProgress: { finished: 0, total: 0, phase: 'autoLoad' },
      revealRequest: null,
      _historyPast: [],
      _historyFuture: [],
      _undoing: false,
    };
  },
  getters: {
    selectElementMap: (state): ComponentEntryType | null => {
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

    /** 请求画布把指定组件移到视口中央（大纲点节点用；画布按 revision 消费） */
    requestReveal(elementId: string) {
      if (!elementId) return;
      const revision = (this.revealRequest?.revision ?? 0) + 1;
      this.revealRequest = { elementId, revision };
    },

    togglePreview() {
      this.isPreview = !this.isPreview;
    },

    /** 打开左侧面板并切到指定 Tab（Header 的组件/接口/变量/字典统计入口） */
    openLeftPanel(tab?: string) {
      this.leftPanelOpen = true;
      if (tab) this.leftPanelTab = tab;
    },

    setLeftPanelOpen(open: boolean) {
      this.leftPanelOpen = open;
    },

    /** AI 助手弹框开关：顶栏按钮、选中元素的浮动工具条都走这里 */
    setAiAssistantOpen(open: boolean) {
      this.aiAssistantOpen = open;
    },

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
      this.schemaRevision += 1;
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
      this.schemaRevision += 1;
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
      // 目标快照要留在 _historyPast 里，不能把它的对象直接交给画布：
      // 画布后续都是就地改，会把这条历史记录一起改掉
      const snapshot = this._historyPast[this._historyPast.length - 1];
      pageStore.elements = cloneDeep(snapshot.elements);
      pageStore.elementsMap = cloneDeep(snapshot.elementsMap);
      pageStore.apis = cloneDeep(snapshot.apis);
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
      this.schemaRevision += 1;
    },

    /**
     * 应用 AI 返回的页面结构（「应用到画布」唯一入口）。
     * elements 与 elementsMap 来自同一份归一化结果，必须整体替换；
     * 接口只增不改不删（出站投影已裁剪，覆盖会丢 headers / requestArgs）；
     * 先拍历史快照；不自动保存、不 forceAutoLoad。
     */
    applyPageSchema({ elements, elementsMap, apis, keepSelection = false }: ApplyPageSchemaPayload) {
      const pageStore = usePageStore();
      this._captureHistory('应用 AI 页面结构');
      pageStore.elements = elements;
      pageStore.elementsMap = elementsMap;
      if (apis && Object.keys(apis).length) {
        const merged: Record<string, ApiDefinition> = { ...(pageStore.apis || {}) };
        Object.keys(apis).forEach((apiId) => {
          if (!merged[apiId]) merged[apiId] = apis[apiId];
        });
        // setApis 同时同步 dataStore，新增的 autoLoad 接口会按惯例排队加载
        pageStore.setApis(merged);
      }
      // 局部应用保留选中态，但类型可能已被模型改掉，按新条目刷新
      const kept = keepSelection && this.selectedElement ? elementsMap[this.selectedElement.id] : null;
      this.selectedElement = kept ? { id: kept.id, type: kept.type } : null;
      this.isUpdateToolbar = !this.isUpdateToolbar;
      this.isUpdateProps = !this.isUpdateProps;
      this.schemaRevision += 1;
    },

    addElement(element: ComponentType) {
      this._captureHistory(`添加 ${element.name || element.type}`);
      const pageStore = usePageStore();
      // 结构入树（轻量节点），数据入表（扁平条目）。
      // scopeStyle 合并在条目上做：element.config 是模块级 Schema 的共享对象，直接改会污染后续实例。
      const entry = toEntry(element);
      if (entry.config) {
        entry.config.scopeStyle = { ...entry.config.scopeStyle, ...entry.config.style };
      }
      pageStore.elements.push(toLightTree(element));
      pageStore.elementsMap[element.id] = entry;
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    addChildElements(element: ComponentType & { targetSlot?: string }) {
      this._captureHistory(`添加 ${element.name || element.type}`);
      const pageStore = usePageStore();
      // targetSlot 仅作插槽路由输入，不落盘（toEntry 会把它剔除）
      const { targetSlot = 'default' } = element;
      const newTreeNode = toLightTree(element);

      const deepFind = (list: ComItemType[]) => {
        for (let index = 0; index < list.length; index++) {
          const item = list[index];
          if (item.id == element.parentId) {
            // 结构节点按 targetSlot 插入父节点的 default / 具名插槽
            if (targetSlot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(newTreeNode);
            }
            // 非 default 插槽写入 slots 字段
            else {
              if (!item.slots) item.slots = [];
              let slotItems = item.slots.find((slot) => slot.name === targetSlot);
              if (!slotItems) {
                slotItems = { name: targetSlot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(newTreeNode);
            }

            // 自身与所有后代逐条扁平写入表；放在「父节点确实存在」分支内：
            // 找不到父节点就不该留下只在表里、不在树上的孤儿条目。
            // scopeStyle 合并在条目上做：element.config 是模块级 Schema 的共享对象，直接改会污染后续实例。
            const entry = toEntry(element);
            if (entry.config) {
              entry.config.scopeStyle = { ...entry.config.scopeStyle, ...entry.config.style };
            }
            if (element.config?.props?.formItem) {
              entry.config.props.formItem.name = createId(element.type, 6);
            }
            pageStore.elementsMap[element.id] = entry;
            break;
          }
          // 两个分支都要走：同时有默认子节点和具名插槽的容器（如 TabPanelPage），
          // 用 else if 会让 slots 分支永远进不来。
          if (item.elements?.length) {
            deepFind(item.elements);
          }
          if (item.slots) {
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
     * 通用子树插入（组合组件拖入）：tree 为轻量树，component 含子树（递归扁平写表）。
     * 无 parentId → 根级。与 addChildElements 同构：deepFind + 快照 + isUpdateToolbar。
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

      // 根级插入：无 parentId，如 RootDropZone 拖入
      if (!parentId) {
        pageStore.elements.push(...tree);
        writeEntryTree(component, pageStore.elementsMap);
        this.isUpdateToolbar = !this.isUpdateToolbar;
        return;
      }

      const deepFind = (list: ComItemType[]) => {
        for (let index = 0; index < list.length; index++) {
          const item = list[index];
          if (item.id == parentId) {
            // default 插槽直接用 elements
            if (slot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(...tree);
            }
            // 非 default 插槽写入 slots 字段
            else {
              if (!item.slots) item.slots = [];
              let slotItems = item.slots.find((slotItem) => slotItem.name === slot);
              if (!slotItems) {
                slotItems = { name: slot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(...tree);
            }
            writeEntryTree(component, pageStore.elementsMap);
            break;
          }
          // 同 addChildElements：两个分支都要走，else if 会漏掉「既有默认子节点又有具名插槽」的容器
          if (item.elements?.length) {
            deepFind(item.elements);
          }
          if (item.slots) {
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

    editElementInfo({ id, key, value }: { id: string; key: string; value: any }) {
      this._captureHistory('修改属性');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[id];
      if (item) item.config.props[`${key}`] = value;
    },

    /**
     * 重命名组件（大纲里双击改名）。
     * 名字存在两处：结构树节点的 `name`（大纲显示它）和 elementsMap 的 `name`（右侧面板标题）。
     * editElementInfo 写的是 config.props，改不到名字，所以单开一个 action。
     */
    renameElement(id: string, name: string): boolean {
      const next = typeof name === 'string' ? name.trim() : '';
      if (!id || !next) return false;

      const pageStore = usePageStore();
      const treeNode = findNodeById(pageStore.elements, id);
      const entry = pageStore.elementsMap?.[id];
      if (!treeNode && !entry) return false;
      if ((treeNode?.name ?? entry?.name) === next) return false;

      this._captureHistory('重命名组件');
      if (treeNode) treeNode.name = next;
      if (entry) entry.name = next;
      // 画布浮动工具条按名字测宽，名字变了要重新测量
      this.isUpdateToolbar = !this.isUpdateToolbar;
      return true;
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

    /** 批量写入可见文案（AI 文案生成）；只改已存在的字符串字段，整批算一次撤销 */
    applyElementCopyValues(changes: CopyValueChange[]): number {
      const pageStore = usePageStore();
      const applicable: Array<{ change: CopyValueChange; entry: ComponentEntryType }> = [];
      changes.forEach((change) => {
        const entry = pageStore.elementsMap?.[change.id];
        if (entry && canApplyCopyValue(entry, change)) applicable.push({ change, entry });
      });
      if (!applicable.length) return 0;
      this._captureHistory('应用 AI 文案');
      applicable.forEach(({ change, entry }) => applyCopyValue(entry, change));
      this.isUpdateToolbar = !this.isUpdateToolbar;
      this.isUpdateProps = !this.isUpdateProps;
      this.schemaRevision += 1;
      return applicable.length;
    },

    /** 事件动作链（AI 生成）：替换指定事件的动作，整批算一次撤销 */
    applyElementEventActions(payload: {
      elementId: string;
      eventName: string;
      nickName?: string;
      actions: Action[];
    }): boolean {
      const pageStore = usePageStore();
      const entry = pageStore.elementsMap?.[payload.elementId];
      if (!entry || !payload.actions.length) return false;
      this._captureHistory('应用 AI 事件动作');
      const config = entry.config;
      const events = (config.events ||= []);
      let binding = events.find((event) => event?.eventName === payload.eventName);
      if (!binding) {
        binding = { nickName: payload.nickName || payload.eventName, eventName: payload.eventName, actions: [] };
        events.push(binding);
      }
      binding.actions = payload.actions;
      this.isUpdateToolbar = !this.isUpdateToolbar;
      this.isUpdateProps = !this.isUpdateProps;
      this.schemaRevision += 1;
      return true;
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

    /** 元素级样式集：undefined 表示继承父级；离散操作，进入撤销历史 */
    setElementStyleSet(elementId: string, styleSetId?: string) {
      this._captureHistory('配置样式集');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[elementId];
      if (item) {
        if (styleSetId) item.config.styleSetId = styleSetId;
        else delete item.config.styleSetId;
      }
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    /** 交互效果：空数组 / undefined 时删除字段；进入撤销历史 */
    setElementEffects(elementId: string, effects?: EffectConfig[]) {
      this._captureHistory('配置交互效果');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[elementId];
      if (item) {
        if (effects && effects.length) item.config.effects = effects;
        else delete item.config.effects;
      }
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    removeElement(elementId: string) {
      this._captureHistory('删除组件');
      const pageStore = usePageStore();
      const idsToRemove = collectDescendantIds(pageStore.elements, elementId);
      idsToRemove.forEach((id) => delete pageStore.elementsMap[id]);
      pageStore.elements = removeNodeFromTree(pageStore.elements, elementId);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner', targetSlot?: string) {
      const pageStore = usePageStore();
      if (draggingId === targetId) return;
      // 目标必须真实存在：大纲里的虚拟插槽分组 id 是合成的，下面「先摘再插」找不到目标会把节点弄丢
      if (!findNodeById(pageStore.elements, targetId)) return;
      // 也不能挪进自己的后代：摘掉后目标随之消失，同样找不回来
      if (collectDescendantIds(pageStore.elements, draggingId).includes(targetId)) return;
      this._captureHistory('移动组件');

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

    moveElement(direction: -1 | 1, elementId?: string) {
      const pageStore = usePageStore();
      const targetId = elementId ?? this.selectedElement?.id;
      if (!targetId) return;
      this._captureHistory('移动组件');
      // swapSibling 已递归 elements + slots，插槽里的节点也能在槽内上下移动
      if (swapSibling(pageStore.elements, targetId, direction)) {
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    /** 复制组件（默认复制当前选中的），返回新节点 id */
    copyElement(elementId?: string): string | null {
      const pageStore = usePageStore();
      const sourceId = elementId ?? this.selectedElement?.id;
      if (!sourceId) return null;

      const sourceTreeNode = findNodeById(pageStore.elements, sourceId);
      if (!sourceTreeNode) return null;

      this._captureHistory('复制组件');
      const { tree: newTreeNode, component: rootClone } = cloneElementTree(sourceTreeNode, pageStore.elementsMap);

      if (!insertAfter(pageStore.elements, sourceId, newTreeNode)) return null;
      writeEntryTree(rootClone, pageStore.elementsMap);
      pageStore.elements = [...pageStore.elements];
      this.isUpdateToolbar = !this.isUpdateToolbar;
      return newTreeNode.id;
    },
  },
});
