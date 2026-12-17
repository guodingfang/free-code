import { defineStore } from 'pinia';
import {
  ComItemType,
  ComponentEntryType,
  ComponentType,
  PageOverlay,
  ApiDefinition,
  ApiTransform,
  type Action,
  type EffectConfig,
  type PageDictRef,
  type PageVariable,
  type ChartGridView,
  type DisplayOverride,
  type TableColumnView,
  type ComponentLoadingPlaceholderOverride,
} from '@free-code/types';
import { usePageStore } from './page';
import { useDataStore } from './data';
import { cloneDeep } from 'lodash-es';
import { createId } from '@free-code/utils';
import type { CSSProperties } from 'vue';
import { findNodeById, removeNodeFromTree, insertAfter, swapSibling, collectDescendantIds } from './editor/treeUtils';
import { cloneElementTree, writeEntryTree, toEntry, toLightTree } from './editor/cloneUtils';
import { applyCopyValue, canApplyCopyValue, type CopyValueChange } from './editor/copyValues';

/** 页面级资产：只回退元素树会让恢复的结构引用到已撤销的变量 / 字典，必须一起进快照 */
export interface PageAssetsSnapshot {
  variables: PageVariable[];
  dicts: PageDictRef[];
  /** PageConfig 带 CSSProperties，会让 pinia 的 store 类型推断去引用 csstype；这里只要求结构可还原 */
  config: Record<string, any>;
  events: Array<{ name: string; value: string }>;
}

export interface HistorySnapshot extends PageAssetsSnapshot {
  label: string;
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  apis: Record<string, ApiDefinition>;
  overlays: PageOverlay[];
  activeLayerId: string | null;
}

function capturePageAssets(): PageAssetsSnapshot {
  const pageStore = usePageStore();
  return {
    // state 里这两项声明成可选，快照统一收成数组，回退时不再需要判空
    variables: cloneDeep(pageStore.variables || []),
    dicts: cloneDeep(pageStore.dicts || []),
    config: cloneDeep(pageStore.config) as unknown as Record<string, any>,
    events: cloneDeep(pageStore.events),
  };
}

function restorePageAssets(snapshot: PageAssetsSnapshot) {
  const pageStore = usePageStore();
  pageStore.setPageConfig(snapshot.config);
  pageStore.setVariables(snapshot.variables);
  pageStore.setDicts(snapshot.dicts);
  pageStore.events = cloneDeep(snapshot.events);
}

/** 应用整页草稿：只给 elements/elementsMap 是「改写结构」，带上页面级资产就是「整页替换」 */
export interface ApplyPageSchemaPayload {
  elements: ComItemType[];
  elementsMap: Record<string, ComponentEntryType>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  dicts?: PageDictRef[];
  config?: unknown;
  events?: Array<{ name: string; value: string }>;
  overlays?: PageOverlay[];
  /** null = 跟随模块（清空页面级）；缺省 = 不动现有选择 */
  styleSetIds?: string[] | null;
  /** true = 用这份 apis 整份替换（整页草稿）；缺省只在缺 id 时补齐（AI 改写结构） */
  replaceApis?: boolean;
  keepSelection?: boolean;
}

export interface EditorState {
  selectedElement: { type: string; id: string } | null;
  isUpdateToolbar: boolean;
  isUpdateProps: boolean;
  isPreview: boolean;
  /** 鐎归潻缂氶弲鍫曟閵忊剝绶查柡鍕靛灠閹胶浠﹂弴鐐电；闁挎稑婀歟ader 缂備胶鍠曢鎼佸礂閵夈儱缍撳☉鎾虫捣缁鳖亝娼忛幋婵囩彜濡炪倗鏁诲浼村礂鏉堚晜鏆忛柨娑樼焷濞夋洜绱掗崟顏咁偨濞ｅ洦绻冪€垫棃宕ョ仦缁㈠妱闁?*/
  leftPanelOpen: boolean;
  /** AI 闁告柡鏅滄晶婊冾嚕鐟欏嫷鏀遍柡鍕靛灠閹線骞嶉幘宕囩；闁挎稑鐗撻妴濠囧冀韫囨挸寮抽柛娆欑导缁楀矂鎮界拠鑼伌婵炴惌鍠栨慨鈺侇啅閵夈儱寰旈柡澶嗏偓鍐插綑闁汇埄鐓夌槐婵堟崉閵娧呯煁濞寸姵婀圭换姘跺箰娴ｅ憡鍊辨慨婵勫劵缁?*/
  aiAssistantOpen: boolean;
  /** 鐎归潻缂氶弲鍫曟閵忊剝绶茬憸鐗堟尭婢?Tab闁挎稑鐗嗚ぐ鍥磹閼归偊娼?apps/editor/src/config/leftPanel.ts 闁?LEFT_PANEL_TABS闁?*/
  leftPanelTab: string;
  /** 濡炪倗鏁诲鎵磼閹惧鈧垶鎯冮崟鈹惧亾鐏炵厧鏁╅柕鍡楃▌缁辩檰I 閹煎瓨姊婚弫?/ 闁逛勘鍊濋弨?/ 闂佹彃绉存禒?/ 闁告ê妫楄ぐ鍓佹崉鐎圭姵绁?+1闁挎稑鏈铏规崉椤栫偞妗ㄩ柡澶嬪鐎垫粎鈧懓鍟崺娑㈠棘閼割兘鍋?*/
  schemaRevision: number;
  /**
   * 闁汇垼顕х粩鐑藉箰閸屾繃绁伴柣妤€鐗婂﹢浼存晬濮樺啿娈版俊顐熷亾鐎殿喒鍋撳┑?/ 缂備焦鎸诲顐﹀触?+1闁挎稑鐭侀鈧?EditorFreeRender 闁轰胶绻濈紞瀣煂瀹ュ棗鐦弶鐐差潟閳?
   */
  runtimeSelfCheckRevision: number;
  /** 闁煎浜濋ˉ鍛交濞戞粠鏀藉☉鎿冨弿缁变即鎮界拠鑼伌闂侇剦鍠氶崓鐢稿Υ娴ｅ憡褰ラ柟鍦厴閺侇厽绋夋惔锝囨そ閺夊牊鍨靛▍鎺撶閵堝嫮闉嶉梺顔尖偓鐕佹矗閻犱讲鏅為惌?*/
  runtimeSelfCheckRunning: boolean;
  /** 闁煎浜濋ˉ鍛交濞戞ê顔婇柨娑樻綂utoLoad 闂傚啳鍩栭宀勫及椤栨艾鍤掔紓浣规尰濞碱偊鎯冮崟顒佹闁硅鍠楃花顕€寮敮顔剧event 闂傚啳鍩栭宀勫及椤栨艾鍤掓繝鏇熸⒒缁矂鎯冮崟顏嗙殤濞寸姾鍩栭弳鐔兼晬?*/
  runtimeSelfCheckProgress: { finished: number; total: number; phase: 'autoLoad' | 'event' };
  /** 濠㈠爢鍛牚闁绘劗顢婃俊顓㈡倷閻熺増鍊甸悹鍥敱閻即鎮界拠鑼伌妤犵偛纾簺閻庤鐭紞鍛存晬濞変躬vision 闁煎浜滈·鍐晬鐏炶姤鍊卞☉鎾亾缂備礁瀚▎銏℃交閻愰潧浠☉鎾卞€栭鍏肩▕閻斿墎绐楅梺鎻掔У閺屽﹦鈧鐭紞鍛村Υ?*/
  revealRequest: { elementId: string; revision: number } | null;
  _historyPast: HistorySnapshot[];
  _historyFuture: HistorySnapshot[];
  _undoing: boolean;
}

/** 原地挪动数组元素；越界 / 同位置返回 false（调用方据此跳过写入与历史快照） */
function moveItemInPlace(list: any[], from: number, to: number): boolean {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
  if (from === to) return false;
  if (from < 0 || to < 0 || from >= list.length || to >= list.length) return false;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  return true;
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
        if (state.selectedElement.type === 'Overlay')
          return pageStore.overlayEntry(state.selectedElement.id) as ComponentEntryType | null;
        return pageStore.elementsMap[state.selectedElement.id] || null;
      }
      return null;
    },
  },
  actions: {
    setSelectedElement(element: any) {
      this.selectedElement = element;
    },

    /** 閻犲洭鏀遍惇浼存偨鐠囪尙顏撮柟璺猴攻鐎垫氨鈧姘ㄧ划宥嗙閸撲絿鈺呭礆閹峰矈娼掗柛娆欑导閼垫垶寰勯鍡欑濠㈠爢鍛牚闁绘劗顢婃俊顓㈡倷閸︻厽鏆忛柨娑欑〒閺佸墽鏁崘鈺佺樆 revision 婵炴垵鐗愰崹鍌炴晬?*/
    requestReveal(elementId: string) {
      if (!elementId) return;
      const revision = (this.revealRequest?.revision ?? 0) + 1;
      this.revealRequest = { elementId, revision };
    },

    togglePreview() {
      usePageStore().syncActiveLayer();
      this.isPreview = !this.isPreview;
    },

    /** 闁瑰灚鎸哥槐鎴濐啅閿旀寧娅犻梻鍫涘灪濠㈡﹢鐛捄鍝勭€奸柛鎺斿鐎垫氨鈧?Tab闁挎稑婀歟ader 闁汇劌瀚划宥嗙?闁规亽鍎辫ぐ?闁告瑦锕㈤崳?閻庢稒顨呴崥鈧紓浣哄枙椤撴悂宕楅妷銉ョ稉闁?*/
    openLeftPanel(tab?: string) {
      this.leftPanelOpen = true;
      if (tab) this.leftPanelTab = tab;
    },

    setLeftPanelOpen(open: boolean) {
      this.leftPanelOpen = open;
    },

    /** AI 闁告柡鏅滄晶婊冾嚕鐟欏嫷鏀辩€殿喒鍋撻柛蹇曨劜缁辩増銇勯懜鐢靛焿闁圭顦甸幐鎶藉Υ娓氣偓閳ь剙顦懙鎴﹀礂閸愵亞顦遍柣銊ュ鐠囩偤宕濋妸銉ょ矗闁稿繘鏀卞顖炴焾閸婄喕娉查弶鈺傜懇閸?*/
    setAiAssistantOpen(open: boolean) {
      this.aiAssistantOpen = open;
    },

    _captureHistory(label: string = 'operation') {
      if (this._undoing) return;
      const pageStore = usePageStore();
      pageStore.syncActiveLayer();
      this._historyPast.push({
        label,
        elements: cloneDeep(pageStore.elements),
        elementsMap: cloneDeep(pageStore.elementsMap),
        apis: cloneDeep(pageStore.apis || {}),
        overlays: cloneDeep(pageStore.overlays),
        activeLayerId: pageStore.activeLayerId,
        ...capturePageAssets(),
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
        overlays: cloneDeep(pageStore.overlays),
        activeLayerId: pageStore.activeLayerId,
        ...capturePageAssets(),
      });
      const snapshot = this._historyPast.pop()!;
      pageStore.elements = snapshot.elements;
      pageStore.elementsMap = snapshot.elementsMap;
      pageStore.apis = snapshot.apis;
      pageStore.overlays = snapshot.overlays;
      pageStore.activeLayerId = snapshot.activeLayerId;
      if (snapshot.activeLayerId) {
        const overlay = pageStore.overlays.find((item) => item.id === snapshot.activeLayerId);
        if (overlay) {
          pageStore.elements = overlay.elements;
          pageStore.elementsMap = overlay.elementsMap;
        }
      } else {
        pageStore.mainElements = snapshot.elements;
        pageStore.mainElementsMap = snapshot.elementsMap;
      }
      restorePageAssets(snapshot);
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
        overlays: cloneDeep(pageStore.overlays),
        activeLayerId: pageStore.activeLayerId,
        ...capturePageAssets(),
      });
      const snapshot = this._historyFuture.pop()!;
      pageStore.elements = snapshot.elements;
      pageStore.elementsMap = snapshot.elementsMap;
      pageStore.apis = snapshot.apis;
      pageStore.overlays = snapshot.overlays;
      pageStore.activeLayerId = snapshot.activeLayerId;
      if (snapshot.activeLayerId) {
        const overlay = pageStore.overlays.find((item) => item.id === snapshot.activeLayerId);
        if (overlay) {
          pageStore.elements = overlay.elements;
          pageStore.elementsMap = overlay.elementsMap;
        }
      } else {
        pageStore.mainElements = snapshot.elements;
        pageStore.mainElementsMap = snapshot.elementsMap;
      }
      restorePageAssets(snapshot);
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
      this.schemaRevision += 1;
    },

    jumpToHistory(index: number) {
      // index 闁?_historyPast 濞戞搩鍘惧▓鎴炴媴瀹ュ洨鏋傞柨娑樼焷閻戯箓宕氶幏宀婂殙闁绘鍩栭埀顑跨閹宕氶悩缁樼彑閻犲洢鍎扮紞鍛磾椤旇崵顓洪柛姘捣濞堟垿骞嶉埀顒勫嫉婢跺寒鍞剁憸?
      const pageStore = usePageStore();
      if (index < 0 || index >= this._historyPast.length) return;
      this._undoing = true;
      // 鐟滅増鎸告晶鐘绘偐閼哥鍋?+ index 濞戞柨顑呴幃妤呮儍閸曨噮鍞剁憸鐗堟礈浜涢柛?future
      const removed = this._historyPast.splice(index + 1);
      this._historyFuture = [
        {
          label: 'current state',
          elements: cloneDeep(pageStore.elements),
          elementsMap: cloneDeep(pageStore.elementsMap),
          apis: cloneDeep(pageStore.apis || {}),
          overlays: cloneDeep(pageStore.overlays),
          activeLayerId: pageStore.activeLayerId,
          ...capturePageAssets(),
        },
        ...removed,
        ...this._historyFuture,
      ];
      // 闁烩晩鍠楅悥锝堢疀椤愩倕寮鹃悷鏇氳兌閺嗏偓闁?_historyPast 闂佹彃鐭夌槐婵囩▔瀹ュ牆鍘撮柟璺猴工閻ｇ娀鎯冮崟顐殸閻犵儑绱曞ú鍧楀箳閵夈倖鍞夌紓浣圭懅閺佸墽鏁崘璺ㄧ獥
      // 闁汇垼顕х粩鐑藉触鎼达絿鏁鹃梺顔垮Г濡插摜浜搁崡鐐村嬀闁衡偓閻у摜绀夊ù鍏肩婵″憡娼诲▎鎰拫闁告ê妫楄ぐ鍓佹媼閺夎法绉垮☉鎾亾閻犙囨敱閺佸ジ骞?
      const snapshot = this._historyPast[this._historyPast.length - 1];
      pageStore.elements = cloneDeep(snapshot.elements);
      pageStore.elementsMap = cloneDeep(snapshot.elementsMap);
      pageStore.apis = cloneDeep(snapshot.apis);
      pageStore.overlays = cloneDeep(snapshot.overlays);
      pageStore.activeLayerId = snapshot.activeLayerId;
      if (snapshot.activeLayerId) {
        const overlay = pageStore.overlays.find((item) => item.id === snapshot.activeLayerId);
        if (overlay) {
          pageStore.elements = overlay.elements;
          pageStore.elementsMap = overlay.elementsMap;
        }
      } else {
        pageStore.mainElements = pageStore.elements;
        pageStore.mainElementsMap = pageStore.elementsMap;
      }
      restorePageAssets(snapshot);
      useDataStore().syncApis(pageStore.apis);
      this._undoing = false;
      this.schemaRevision += 1;
    },

    /**
     * 应用一份页面内容。只给 elements/elementsMap/apis 时是「改写结构」（AI 对话）；
     * 带上 variables/dicts/config/overlays 时是「整页替换」（Agent 草稿），顺序与 setPageData 一致：
     * 配置 → 变量 → 字典 → 结构 → 数据源，autoLoad 发出时才读得到新的 env / 变量。
     */
    applyPageSchema(payload: ApplyPageSchemaPayload) {
      const { elements, elementsMap, apis, variables, dicts, config, events, overlays, styleSetIds } = payload;
      const { replaceApis = false, keepSelection = false } = payload;
      const pageStore = usePageStore();
      this._captureHistory('operation');

      // 整页替换先切回主页面：否则会写进正在编辑的弹框层，主页面还是旧的
      if (overlays) pageStore.switchLayer(null);
      if (config !== undefined) pageStore.setPageConfig(config);
      if (variables) pageStore.setVariables(variables);
      if (dicts) pageStore.setDicts(dicts);
      if (events) pageStore.events = events;
      if (styleSetIds !== undefined) pageStore.setPageStyleSetIds(styleSetIds);

      // 与 addElement 同一套对齐：渲染读 config.style，样式面板读 config.scopeStyle。
      // AI / 导入的条目只带 style，不对齐的话面板显示为空，且面板第一次写回会把 style 覆盖掉。
      Object.values(elementsMap).forEach((entry) => {
        if (entry?.config) entry.config.scopeStyle = { ...entry.config.scopeStyle, ...entry.config.style };
      });

      pageStore.elements = elements;
      pageStore.elementsMap = elementsMap;
      if (overlays) {
        pageStore.overlays = overlays;
        pageStore.activeLayerId = null;
        pageStore.mainElements = elements;
        pageStore.mainElementsMap = elementsMap;
      }

      if (apis && (replaceApis || Object.keys(apis).length)) {
        // 改写结构时保留页面已有接口（组件可能仍在引用）；整页替换时以草稿为准，避免旧 autoLoad 继续发请求
        const nextApis: Record<string, ApiDefinition> = replaceApis ? { ...apis } : { ...(pageStore.apis || {}) };
        if (!replaceApis) {
          Object.keys(apis).forEach((apiId) => {
            if (!nextApis[apiId]) nextApis[apiId] = apis[apiId];
          });
        }
        pageStore.setApis(nextApis);
      }

      const kept = keepSelection && this.selectedElement ? elementsMap[this.selectedElement.id] : null;
      this.selectedElement = kept ? { id: kept.id, type: kept.type } : null;
      this.isUpdateToolbar = !this.isUpdateToolbar;
      this.isUpdateProps = !this.isUpdateProps;
      this.schemaRevision += 1;
    },

    addElement(element: ComponentType) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      // 缂備焦鎸婚悗顖炲礂閵夛妇鍩愰柨娑樼墣娴溿倝鏌岃箛姘濋柣鎰缁辨岸鏁嶇仦鐐闁硅鍠栭崣鍡欐偘椤帞绀勯柟鍏哥闁解晠寮堕敍鍕獥闁挎稑顦埀?
      // scopeStyle 闁告艾鐗嗛懟鐔煎捶閵婏附钂嬮柣鈺婂枙缁楀倿宕戝鍓х獥element.config 闁哄嫷鍨辫啯闁秆勵殘妤?Schema 闁汇劌瀚崣鈩冪椤愩埄鍤犻悹鐐╂缁辨繈鎯勭€涙ê澶嶉柡鈧柅娑氱獥婵厜鍓濋悡瀣触鎼达絿鏁鹃悗鍦仒缁躲儵濡?
      const entry = toEntry(element);
      if (entry.config) {
        entry.config.scopeStyle = { ...entry.config.scopeStyle, ...entry.config.style };
      }
      pageStore.elements.push(toLightTree(element));
      pageStore.elementsMap[element.id] = entry;
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    addChildElements(element: ComponentType & { targetSlot?: string }) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      // targetSlot 濞寸姴鎳嶇紞鏃堝箵閹烘挃顐ゆ崉椤栨粍鏆犻弶鍫熸尭閸欏棝鏁嶇仦鑲╃憹闁解偓閻ｅ本纾搁柨娑樻緟oEntry 濞村吋纰嶆俊鍝モ偓鐟板暙婢а囨⒔閵堝繒绀?
      const { targetSlot = 'default' } = element;
      const newTreeNode = toLightTree(element);

      const deepFind = (list: ComItemType[]) => {
        for (let index = 0; index < list.length; index++) {
          const item = list[index];
          if (item.id == element.parentId) {
            // 缂備焦鎸婚悗顖炴嚍閸屾粌浠柟?targetSlot 闁圭粯甯掗崣鍡涙偉閹澘螡闁绘劕婀卞▓?default / 闁稿繐鍢查幃鏇㈠箵閹烘挃?
            if (targetSlot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(newTreeNode);
            }
            // 闂?default 闁圭粯甯楄潕闁告劖鐟ラ崣?slots 閻庢稒顨嗛?
            else {
              if (!item.slots) item.slots = [];
              let slotItems = item.slots.find((slot) => slot.name === targetSlot);
              if (!slotItems) {
                slotItems = { name: targetSlot, elements: [] };
                item.slots.push(slotItems);
              }
              slotItems.elements.push(newTreeNode);
            }

            // 闁煎浜ｉ棅鈺傜▔鎼粹剝鍊靛ù鐙呯秮閳ь剚鍔栧顖炲礃濞嗘帇鈧啴鏁嶅☉娆忣棟濞戞挸绉撮崺宀勬偉閹澘螡闁绘劙鈧稓鐟濋柣锝嗙懃椤掓繈宕曢崠锛勫耿scopeStyle 闁革负鍔嶅顖炴儎椤旇崵鐟愰柛姘墕閼荤喖鏁嶇仦钘夌劶闁衡偓閻熸澘褰欏ù?Schema闁?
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
          // 濞戞挶鍊撻柌婊堝礆閸℃ɑ鏆滈梺顔尖偓鐕佹矗閻犙冨簻缁变即宕ョ仦鐐槯闁哄牆顦电划顖滄媼閵堝懐鎽嶉柤鍝勫€婚崑锝夊椽鐏炶棄寰旈柛姘У瑜板啫危閻ｅ本鐣遍悗鍦嚀濞呮帡鏁嶉崼婵愭搐 TabPanelPage闁挎稑顧€缁?
          // 闁?else if 濞村吋淇洪鈧?slots 闁告帒妫欓弫顔碱潩濮濆瞼绠奸弶鈺傜◥缁楀寮堕妷锝傚亾?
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

    /** 闂侇偅姘ㄩ弫銈団偓娑欏姈閻栨煡骞撻幒鎴濆汲闁挎稑鐗忕划宥夊触閸垻鐭嬪ù鐘哄煐鐎氬宕楅妷顖滅闁挎稒顒畆ee 濞戞捇缂氭禍銈夋煂韫囨梻鍩愰柨娑樼暠omponent 闁告凹鍋勯悺娆撳冀閹搭垳骞㈤柡?parentId 闁告娅曢悧瀵哥棯瑜嬮埀?*/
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
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const slot = targetSlot || 'default';

      // 闁哄秴婀辨鍥箵閹烘垵寮抽柨娑欑濡?parentId闁挎稑鑻々?RootDropZone 闁归攱鐗曢崣?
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
            // default 闁圭粯甯楄潕闁烩晛鐡ㄧ敮鎾偨?elements
            if (slot === 'default') {
              if (!item.elements) item.elements = [];
              item.elements.push(...tree);
            }
            // 闂?default 闁圭粯甯楄潕闁告劖鐟ラ崣?slots 閻庢稒顨嗛?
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
          // 闁?addChildElements闁挎稒鐭悮杈ㄧ▔椤忓嫬鐎婚柡鈧鐐插幋閻熸洑娴囬摂瀣晬鐎规攳se if 濞村吋纰嶇槐锟犲箳婢跺牃鍋撶仦鐐紗闁哄牆顦电划顖滄媼閵堝懐鎽嶉柤鍝勫€婚崑锝夊矗閸喐绠掗柛蹇撳槻閹洟骞撻幒鎾旑偊濡村鍥ㄧ暠閻庡湱鎳撳▍?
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
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[id];
      if (item) item.config.props[`${key}`] = value;
    },

    /** 闂佹彃绉撮幊锟犲触瀹ュ牜娲ｉ柛姘湰濡炲倿寮ㄩ崷顓犳尝闁哄瀚悥鍙夌▔?elementsMap 闁?name闁挎稒鐭燿itElementInfo 闁告瑯浜滈崯?config.props闁挎稑鏈弲鐘诲础閺囩偟纾?action闁?*/
    renameElement(id: string, name: string): boolean {
      const next = typeof name === 'string' ? name.trim() : '';
      if (!id || !next) return false;

      const pageStore = usePageStore();
      const treeNode = findNodeById(pageStore.elements, id);
      const entry = pageStore.elementsMap?.[id];
      if (!treeNode && !entry) return false;
      if ((treeNode?.name ?? entry?.name) === next) return false;

      this._captureHistory('operation');
      if (treeNode) treeNode.name = next;
      if (entry) entry.name = next;
      // 闁汇垼顕х粩宄懊归鐓幮楃€规悶鍎遍崣鍧楀级閳╁啫鐦婚柛姘Т閻⊙兠圭€ｎ亶鍟嶉柨娑樿嫰閹洜鈧稒顨呰ぐ澶嬬閸℃凹娲ｉ梺鎻掔У閺屽﹤霉鐎ｎ喖娅?
      this.isUpdateToolbar = !this.isUpdateToolbar;
      return true;
    },

    editElementProps<T>(props: T) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      if (this.selectedElement) {
        const item = pageStore.elementsMap?.[this.selectedElement.id];
        if (item) item.config.props = props;
        this.isUpdateProps = !this.isUpdateProps;
      }
    },

    /** 闁归潧缍婇崳娲礃濞嗗繐寮抽柛娆樺灥椤棝寮崶顭戞敵闁挎稑婀廔 闁哄倸娲﹂、宥夋偨閻旂鐏囬柨娑橆檧缁遍亶宕ｉ鍛毉鐎瑰憡褰冮悺銊╁捶閵娧勭暠閻庢稒顨堥浣圭▔閹绘帞鎽熸繛鍫㈩暜缁辨繈寮€涙ê顥楃紒鐘炽仦缁旀潙鈻庨埄鍐╁闂佸簱鍋?*/
    applyElementCopyValues(changes: CopyValueChange[]): number {
      const pageStore = usePageStore();
      const applicable: Array<{ change: CopyValueChange; entry: ComponentEntryType }> = [];
      changes.forEach((change) => {
        const entry = pageStore.elementsMap?.[change.id];
        if (entry && canApplyCopyValue(entry, change)) applicable.push({ change, entry });
      });
      if (!applicable.length) return 0;
      this._captureHistory('operation');
      applicable.forEach(({ change, entry }) => applyCopyValue(entry, change));
      this.isUpdateToolbar = !this.isUpdateToolbar;
      this.isUpdateProps = !this.isUpdateProps;
      this.schemaRevision += 1;
      return applicable.length;
    },

    /** 濞存粌顑勫▎銏ゅ礉閵娿倗绋婇梺鐐嫕缁辨I 闁汇垻鍠愰崹姘舵晬婢舵稓绐楅柡鍥ㄥ瀹曟煡骞愰崶褏鏆板ù婊冾儎濞嗐垽鎯冮崟顐⑿楀ù锝嗙玻缁辨繈寮€涙ê顥楃紒鐘炽仦缁旀潙鈻庨埄鍐╁闂佸簱鍋?*/
    applyElementEventActions(payload: {
      elementId: string;
      eventName: string;
      nickName?: string;
      actions: Action[];
    }): boolean {
      const pageStore = usePageStore();
      const entry = pageStore.elementsMap?.[payload.elementId];
      if (!entry || !payload.actions.length) return false;
      this._captureHistory('operation');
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
      this._captureHistory('operation');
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

    /** 闁稿繐鍟扮粈宀€鐥閻楀崬顕ｈ箛娑欒偁闁挎稒顒痭defined 閻炴稏鍔庨妵姘辩磼瑜庢竟娆撴偉閸撲線鐛撻柨娑欑〒椤洭寮敐鍡樻儥濞达絾绮ｇ槐婵囨交濞戞ê寮抽柟淇卞€濋弨銏ゅ储閸℃钑?*/
    setElementStyleSet(elementId: string, styleSetId?: string) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[elementId];
      if (item) {
        if (styleSetId) item.config.styleSetId = styleSetId;
        else delete item.config.styleSetId;
      }
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    /** 濞存嚎鍊撶花浼村极閸喓浜柨娑欐皑閳规牠寮幍顔剧煁 / undefined 闁哄啳娉涢崹褰掓⒔閵堝懐鎽熸繛鍫㈩暜缁辫鲸娼诲☉妯哄汲闁逛勘鍊濋弨銏ゅ储閸℃钑?*/
    setElementEffects(elementId: string, effects?: EffectConfig[]) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[elementId];
      if (item) {
        if (effects && effects.length) item.config.effects = effects;
        else delete item.config.effects;
      }
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    /** 组件级加载占位覆盖；空值 = 恢复跟随页面设置 */
    setElementLoadingPlaceholder(elementId: string, placeholder?: ComponentLoadingPlaceholderOverride) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const item = pageStore.elementsMap?.[elementId];
      if (item) {
        if (placeholder && (placeholder.enabled !== undefined || placeholder.mode !== undefined)) {
          item.config.loadingPlaceholder = placeholder;
        } else {
          delete item.config.loadingPlaceholder;
        }
      }
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    removeElement(elementId: string) {
      this._captureHistory('operation');
      const pageStore = usePageStore();
      const idsToRemove = collectDescendantIds(pageStore.elements, elementId);
      idsToRemove.forEach((id) => delete pageStore.elementsMap[id]);
      pageStore.elements = removeNodeFromTree(pageStore.elements, elementId);
      this.isUpdateToolbar = !this.isUpdateToolbar;
    },

    moveNode(draggingId: string, targetId: string, dropType: 'before' | 'after' | 'inner', targetSlot?: string) {
      const pageStore = usePageStore();
      if (draggingId === targetId) return;
      // 闁烩晩鍠楅悥锝堢疀閸涙番鈧繘鎯囬悢椋庢澖閻庢稒锚濠€顏堟晬濮橆兙浜ｇ紒鐐叀閸ｇ兘鎯冮崟顔界彄闁归鍠愯ぐ鍐ㄎｉ挊澶婄€荤紓?id 闁哄嫷鍨伴幃搴ㄥ箣閹邦喗鐣遍柨娑樺缁楀懘妫冮～顑藉亾鐏炶棄甯ラ柟鑺ッ崯鈧柟缁樺竾閳ь剙绉垫竟妯荤▔瀹ュ懎鐓傞柣鈺婂枟閻栵絾瀵煎顓炍╅柤鍝勫€婚崑锝咁嚕閸曨亝涓?
      if (!findNodeById(pageStore.elements, targetId)) return;
      // 濞戞梻鍠嶇粭澶愭嚄閼恒儱鐨抽弶鈺傜閸ゆ粌顔忔潏鈺傜暠闁告艾绨奸崬顒勬晬濮橆厽鍠呴柟鍝勵槸閹鎯勯鐣屽灱闂傚懎绻嬬粻锝呪槈閸縿浜奸柨娑樿嫰閹捇寮介柨瀣棟濞戞挸绉村ú鏍级?
      if (collectDescendantIds(pageStore.elements, draggingId).includes(targetId)) return;
      this._captureHistory('operation');

      // 濞寸姴瀛╅悥鍙夌▔椤撶喐鍠呴柛鎴犲劋鐎氬骞忛崐鐔肺濋柣鎰缁辨瑩宕ョ仦鐐槯闁瑰吋绮庨崒?elements 闁?slots闁?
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
            // 婵炴挸鎳愰幃濠勭矚?entry
            item.slots = item.slots.filter((slot) => slot.elements.length > 0);
            if (item.slots.length === 0) delete item.slots;
          }
          return true;
        });
      };
      pageStore.elements = removeFromTree(pageStore.elements);
      if (!removedNode) return;

      // 闁圭粯甯掗崣鍡涘礆閹殿喗绐楅柡宥呮矗缂嶅懐绱旈鍡欑闁告艾鏈鍌炲箹濠婂懎鍋?elements 闁?slots闁?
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
      this._captureHistory('operation');
      // swapSibling 鐎瑰憡鐓￠埀顒佸笒缂?elements + slots闁挎稑鏈ぐ鍐ㄎｆ禒瀣闁汇劌瀚俊顓㈡倷闁稓鐦嶉柤瀹犳濠€顏勎ｉ挊澶婃暥濞戞挸锕ｇ粭鍛矓鐠囨彃袟
      if (swapSibling(pageStore.elements, targetId, direction)) {
        pageStore.elements = [...pageStore.elements];
        this.isUpdateToolbar = !this.isUpdateToolbar;
      }
    },

    /** 濠㈣泛绉撮崺妤冪磼閸曨亝顐介柨娑樼墦缁垳鎷嬮妶鍜佹Щ闁告帟娉涚紞瀣礈瀹ュ鍋撴径澶庡幀闁汇劌瀚哥槐姘舵晬瀹€鍐闁搞儳鍋為弻濠囨嚍閸屾粌浠?id */
    /**
     * ChartPro 系列拖拽排序：一次手势只记一条历史。
     *
     * 必须由**拖拽开始时**调一次，不能放进 reorder 里 ——
     * hover 型拖拽每穿越一行就调一次 reorder，逐次记历史会把撤销栈刷爆。
     */
    /** TablePro 列拖拽排序：与图表系列同语义，一次手势一条历史 */
    captureTableColumnsDrag() {
      this._captureHistory('operation');
    },

    /**
     * 通用「内部有序列表」写入口：props 上的任意有序数组（数据项 / 描述条目 / 步骤…）。
     *
     * 这类列表没有结构脚本会覆盖它们，直接改 props 即可，画布走 `isUpdateProps` 重绘。
     * 表格列 / 图表系列另有专用方法（它们要同时处理脚本与展示覆盖）。
     */
    reorderPropList(elementId: string, prop: string, from: number, to: number): boolean {
      const pageStore = usePageStore();
      const list = pageStore.elementsMap?.[elementId]?.config?.props?.[prop];
      if (!Array.isArray(list)) return false;
      if (!moveItemInPlace(list, from, to)) return false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /** 切换有序列表某项的静态显隐（三态：未设置 = 跟随数据源） */
    togglePropListItemVisible(elementId: string, prop: string, index: number): boolean {
      const pageStore = usePageStore();
      const list = pageStore.elementsMap?.[elementId]?.config?.props?.[prop];
      if (!Array.isArray(list)) return false;
      const item = list[index];
      if (!item || typeof item !== 'object') return false;
      this._captureHistory('operation');
      item.visible = item.visible === false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /**
     * 写列 / 系列的展示覆盖（**键**格式，整体替换）。
     *
     * 结构脚本会整体替换 `props.columns / grids`，直接改它们等于白改。
     * 覆盖由 `resolveConfig` 在脚本**之后**应用，所以脚本启用时排序/显隐同样有效。
     * 历史由调用方在操作开始时 `capture*Drag` 记一次，这里不重复记。
     */
    setTableView(elementId: string, view: TableColumnView | null): boolean {
      return this._patchDisplayOverride(elementId, 'table', view ?? undefined);
    },

    setChartView(elementId: string, view: ChartGridView | null): boolean {
      return this._patchDisplayOverride(elementId, 'chart', view ?? undefined);
    },

    _patchDisplayOverride(
      elementId: string,
      key: 'table' | 'chart',
      value: TableColumnView | ChartGridView | undefined,
    ): boolean {
      const pageStore = usePageStore();
      const entry = pageStore.elementsMap?.[elementId];
      if (!entry?.config) return false;
      const next: DisplayOverride = { ...(entry.config.displayOverride ?? {}) };
      if (value) {
        if (key === 'table') next.table = value as TableColumnView;
        else next.chart = value as ChartGridView;
      } else {
        delete next[key];
      }
      entry.config = {
        ...entry.config,
        ...(Object.keys(next).length ? { displayOverride: next } : { displayOverride: undefined }),
      };
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /** 调整 TablePro 列顺序 */
    reorderTableColumns(elementId: string, from: number, to: number): boolean {
      const pageStore = usePageStore();
      const columns = pageStore.elementsMap?.[elementId]?.config?.props?.columns;
      if (!Array.isArray(columns)) return false;
      if (!moveItemInPlace(columns, from, to)) return false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /** 设置 TablePro 某列的固定位置（同侧再点一次取消固定） */
    setTableColumnFixed(elementId: string, index: number, fixed: 'left' | 'right'): boolean {
      const pageStore = usePageStore();
      const columns = pageStore.elementsMap?.[elementId]?.config?.props?.columns;
      if (!Array.isArray(columns)) return false;
      const column = columns[index];
      if (!column || typeof column !== 'object') return false;
      this._captureHistory('operation');
      const next = column.fixed === fixed ? '' : fixed;
      if (next) column.fixed = next;
      else delete column.fixed;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /** 切换 TablePro 某列的静态显隐（三态：未设置 = 跟随接口 configField） */
    toggleTableColumnVisible(elementId: string, index: number): boolean {
      const pageStore = usePageStore();
      const columns = pageStore.elementsMap?.[elementId]?.config?.props?.columns;
      if (!Array.isArray(columns)) return false;
      const column = columns[index];
      if (!column || typeof column !== 'object') return false;
      this._captureHistory('operation');
      column.visible = column.visible === false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    captureChartSeriesDrag() {
      this._captureHistory('operation');
    },

    /**
     * 切换 ChartPro 某条系列的静态显隐。
     *
     * 三态：未设置 = 跟随接口 configField；true/false = 强制显示/隐藏（压过接口）。
     * 这里只做 true/false 切换，运行时按 `resolveSeriesVisible` 的优先级判定。
     */
    toggleChartSeriesVisible(elementId: string, gridIndex: number, seriesIndex: number): boolean {
      const pageStore = usePageStore();
      const grids = pageStore.elementsMap?.[elementId]?.config?.props?.grids;
      if (!Array.isArray(grids)) return false;
      const series = grids[gridIndex]?.series;
      if (!Array.isArray(series)) return false;
      const item = series[seriesIndex];
      if (!item || typeof item !== 'object') return false;
      this._captureHistory('operation');
      item.visible = item.visible === false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /**
     * 调整图表之间的顺序（拖动浮层里的分组头）。
     *
     * 与系列排序同一份 `config.props.grids`，画布按数组顺序从上到下渲染。
     */
    reorderChartGrids(elementId: string, from: number, to: number): boolean {
      const pageStore = usePageStore();
      const grids = pageStore.elementsMap?.[elementId]?.config?.props?.grids;
      if (!Array.isArray(grids)) return false;
      if (!moveItemInPlace(grids, from, to)) return false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    /**
     * 把某个图表的系列从 from 挪到 to。
     *
     * 只改 `config.props.grids`，不 bump `schemaRevision`：
     * 画布 `useECharts` 走 `watch(getOption)` 深层读取 grids，挪完自动重绘。
     */
    reorderChartSeries(elementId: string, gridIndex: number, from: number, to: number): boolean {
      const pageStore = usePageStore();
      const grids = pageStore.elementsMap?.[elementId]?.config?.props?.grids;
      if (!Array.isArray(grids)) return false;
      const series = grids[gridIndex]?.series;
      if (!Array.isArray(series)) return false;
      if (!moveItemInPlace(series, from, to)) return false;
      this.isUpdateProps = !this.isUpdateProps;
      return true;
    },

    copyElement(elementId?: string): string | null {
      const pageStore = usePageStore();
      const sourceId = elementId ?? this.selectedElement?.id;
      if (!sourceId) return null;

      const sourceTreeNode = findNodeById(pageStore.elements, sourceId);
      if (!sourceTreeNode) return null;

      this._captureHistory('operation');
      const { tree: newTreeNode, component: rootClone } = cloneElementTree(sourceTreeNode, pageStore.elementsMap);

      if (!insertAfter(pageStore.elements, sourceId, newTreeNode)) return null;
      writeEntryTree(rootClone, pageStore.elementsMap);
      pageStore.elements = [...pageStore.elements];
      this.isUpdateToolbar = !this.isUpdateToolbar;
      return newTreeNode.id;
    },
  },
});
