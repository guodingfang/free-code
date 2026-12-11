import { defineStore } from 'pinia';
import {
  ComponentEntryType,
  ApiDefinition,
  ComItemType,
  PageOverlay,
  PageOverlayConfig,
  PageOverlayKind,
  PageVariable,
  PageConfigProps,
  PageDictRef,
  PAGE_OVERLAY_EVENTS,
  createDefaultPageConfig,
  resolvePageConfig,
} from '@free-code/types';
import type {
  EnvKey,
  ImportSource,
  ModuleEnvConfig,
  PageConfig,
  PageMicroAppConfig,
  RequestInterceptors,
} from '@free-code/types';
import { cloneDeep } from 'lodash-es';
import { shallowRef } from 'vue';
import type { CSSProperties } from 'vue';
import { asArray, normalizeApiDefinitions } from '@free-code/utils/apiNormalize';
import { createId } from '@free-code/utils';
import { storeRequestClient } from '../request';
import { normalizePageData } from './pageNormalize';
import { useDataStore } from './data';
import { useVariableStore } from './variable';
import { useDictStore } from './dict';
import { useEditorStore } from './editor';
import { buildDefaultValueContext, resolveVariableDefault } from './variableDefaults';

export interface PageState {
  pageId: string;
  pageName: string;
  /** 归属模块，供「从模块数据源导入」默认筛选 */
  moduleId?: string | null;
  /** 取自 `GET /modules/detail`；只读展示，不写回页面 JSON */
  moduleName?: string | null;
  /** 模块 URL 段（kebab，如 `new-energy-shaanxi`）；后端按 code 自动生成，拼访问地址用 */
  moduleSlug?: string | null;
  preview_img: string;
  config: PageConfig;
  events: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  dicts?: PageDictRef[];
  /** 三态：undefined 跟随模块，[] 显式禁用，string[] 覆盖；不要归一成 [] */
  styleSetIds?: string[];
  elements: ComItemType[];
  elementsMap: { [key: string]: ComponentEntryType };
  /** 主页面结构（编辑器切到弹框层时 elements 只是当前层的镜像） */
  mainElements: ComItemType[];
  mainElementsMap: { [key: string]: ComponentEntryType };
  /** 独立弹框 / 抽屉层 */
  overlays: PageOverlay[];
  /** 编辑器当前层：null = 主页面 */
  activeLayerId: string | null;
}

/** 本页写入 dictStore 的本地/快照字典 key；不能进 state（换页时据此清理，避免残留） */
const localDictTypes = new Set<string>();

/** 已成功拉取过 `/modules/detail` 的模块；不能靠字段存在判断（无拦截器时字段就是 undefined）。 */
const moduleContextLoaded = new Set<string>();

/** 模块名称缓存：预拉详情与 setPageData 先后顺序无关 */
const moduleNames = new Map<string, string | null>();

/** 按 moduleId 缓存有序样式集 id；不放进 PageState，否则保存序列化会写进 schema。 */
const moduleStyleSetIdsByModule = shallowRef<Record<string, string[]>>({});

/** 在途的模块详情请求（按 moduleId 去重）；不缓存结果，结算即删 */
const moduleContextRequests = new Map<string, Promise<ModuleContext | null>>();

export interface ModuleContext {
  name?: string | null;
  /** 模块 URL 段（kebab），由后端按 code 自动生成；缺省时前端退回 code 自己 kebab 化 */
  slug?: string | null;
  code?: string | null;
  envs?: Partial<Record<EnvKey, ModuleEnvConfig>>;
  interceptors?: RequestInterceptors;
  /** 后端 `ModuleVO.styleSetIds`，可能是 integer */
  styleSetIds?: Array<number | string>;
}

export const usePageStore = defineStore('page', {
  state: (): PageState => {
    return {
      pageId: '',
      pageName: '',
      preview_img: '',
      config: createDefaultPageConfig(),
      events: [],
      apis: {},
      variables: [],
      dicts: [],
      // 必须出现在 state() 里：只在接口上声明会让 store 属性游离于 `$state` 之外，
      // 保存序列化 `$state` 就丢掉整个页面样式集（含顺序），预览/发布只回落到模块
      styleSetIds: undefined,
      elements: [],
      elementsMap: {},
      mainElements: [],
      mainElementsMap: {},
      overlays: [],
      activeLayerId: null,
    };
  },
  getters: {
    /** 页面归属模块关联的样式集 id（保持模块配置顺序），未拉到时为空数组 */
    moduleStyleSetIds(): string[] {
      const moduleId = this.moduleId ? String(this.moduleId) : '';
      return moduleId ? (moduleStyleSetIdsByModule.value[moduleId] ?? []) : [];
    },
  },
  actions: {
    /** 运行时同步结构：不解析引用、不播种变量、不排队；传引用而非拷贝，组件写回才能带动上游。 */
    setElements(elements: ComItemType[], elementsMap: { [key: string]: ComponentEntryType }) {
      this.mainElements = elements;
      this.mainElementsMap = elementsMap;
      if (!this.activeLayerId) {
        this.elements = elements;
        this.elementsMap = elementsMap;
      }
    },

    /** 把当前层写回它的归属（主页面或 overlay），切层/保存前必须调用 */
    syncActiveLayer() {
      if (this.activeLayerId) {
        const overlay = this.overlays.find((item) => item.id === this.activeLayerId);
        if (overlay) {
          overlay.elements = this.elements;
          overlay.elementsMap = this.elementsMap;
          return;
        }
      }
      this.mainElements = this.elements;
      this.mainElementsMap = this.elementsMap;
    },

    /** 编辑器层切换：null = 主页面；画布和页面树都读 elements 镜像 */
    switchLayer(layerId: string | null) {
      this.syncActiveLayer();
      const overlay = layerId ? this.overlays.find((item) => item.id === layerId) : null;
      this.activeLayerId = overlay ? overlay.id : null;
      if (overlay) {
        this.elements = overlay.elements;
        this.elementsMap = overlay.elementsMap;
      } else {
        this.elements = this.mainElements;
        this.elementsMap = this.mainElementsMap;
      }
    },

    /** 叠加根条目：让现有事件面板把 overlay.config.events 当成一个组件的 events 来编辑 */
    overlayEntry(id: string): Record<string, any> | null {
      const overlay = this.overlays.find((item) => item.id === id);
      if (!overlay) return null;
      return {
        id: overlay.id,
        type: 'Overlay',
        name: overlay.name,
        config: overlay.config,
        events: PAGE_OVERLAY_EVENTS,
      };
    },

    createOverlay(kind: PageOverlayKind): PageOverlay {
      this.syncActiveLayer();
      const sequence = this.overlays.length + 1;
      const label = kind === 'drawer' ? '抽屉' : '弹框';
      const name = `${label} ${sequence}`;
      let variableIndex = sequence;
      let visibleVar = `overlay_${variableIndex}_visible`;
      while ((this.variables || []).some((variable) => variable.name === visibleVar)) {
        variableIndex += 1;
        visibleVar = `overlay_${variableIndex}_visible`;
      }
      const overlay: PageOverlay = {
        id: createId('overlay'),
        kind,
        name,
        title: name,
        visibleVar,
        zIndex: 2000 + sequence,
        elements: [],
        elementsMap: {},
        config: {
          events: [],
          closeOnClickModal: false,
          closeOnPressEscape: true,
          destroyOnClose: false,
          showFooter: true,
          confirmText: '确定',
          cancelText: '取消',
          closeOnConfirm: true,
        },
      };
      this.overlays.push(overlay);
      this.upsertVariable({
        name: visibleVar,
        defaultValue: false,
        type: 'boolean',
        description: `${name}可见变量（弹框内置）`,
      });
      this.switchLayer(overlay.id);
      return overlay;
    },

    updateOverlay(id: string, patch: Omit<Partial<PageOverlay>, 'config'> & { config?: Partial<PageOverlayConfig> }) {
      const overlay = this.overlays.find((item) => item.id === id);
      if (!overlay) return;
      const { config, ...rest } = patch;
      Object.assign(overlay, rest);
      if (config) overlay.config = { ...overlay.config, ...config };
    },

    removeOverlay(id: string) {
      const removed = this.overlays.find((overlay) => overlay.id === id);
      if (this.activeLayerId === id) {
        this.switchLayer(null);
      } else {
        this.syncActiveLayer();
      }
      this.overlays = this.overlays.filter((overlay) => overlay.id !== id);
      // 内置可见变量没有其它层共用时一并删除；页面动作若仍引用它会失去目标，删除前会提示层删除确认
      if (removed?.visibleVar && !this.overlays.some((overlay) => overlay.visibleVar === removed.visibleVar)) {
        this.removeVariable(removed.visibleVar);
      }
    },

    /**
     * 保存真值：主页面 + overlays；编辑镜像/mainElements 等运行时字段不落库。
     * `styleSetIds` 显式发 null：后端「缺省 = 保留旧值」（灰度期旧编辑器不发这个键），
     * 只有 null 才能表达「切回跟随模块」，内部状态仍用 undefined 表示三态。
     */
    buildPageSnapshot(): Record<string, any> {
      this.syncActiveLayer();
      const state = this.$state as unknown as Record<string, any>;
      // moduleSlug / moduleCode 是从 modules/detail 读来的派生值，不该写进页面 JSON
      const {
        mainElements,
        mainElementsMap,
        activeLayerId,
        elements,
        elementsMap,
        moduleCode: _moduleCode,
        moduleSlug: _moduleSlug,
        ...rest
      } = state;
      return {
        ...rest,
        elements: this.mainElements,
        elementsMap: this.mainElementsMap,
        overlays: this.overlays,
        styleSetIds: this.styleSetIds ?? null,
      };
    },

    setPageData(data: any) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        console.warn('[PageStore] setPageData 收到非对象数据，已忽略');
        return;
      }
      const normalized = normalizePageData(data);
      this.pageId = data.pageId;
      this.pageName = data.pageName;
      // 页面详情只提供 moduleId；名称 / 拦截器 / 环境一律走 modules/detail（见 refreshModuleContext）。
      const nextModuleId = data.moduleId ? String(data.moduleId) : null;
      this.moduleName = nextModuleId ? (moduleNames.get(nextModuleId) ?? null) : null;
      this.moduleId = data.moduleId;
      // 模块上下文必须早于 syncApis：autoLoad 发出时才现算 envs / L1。
      const dataStore = useDataStore();
      dataStore.setPageModule(this.moduleId ? String(this.moduleId) : undefined);
      this.preview_img = data.preview_img;
      this.config = resolvePageConfig(data.config);
      this.events = normalized.events;
      this.apis = normalized.apis;
      this.variables = normalized.variables;
      this.dicts = normalized.dicts;
      // 字典先占 loading 占位，否则 ensureLoaded 会拿 /dicts/list 的第一条覆盖正确结果。
      const dictStore = useDictStore();
      localDictTypes.forEach((dictType) => dictStore.remove(dictType));
      localDictTypes.clear();
      dictStore.seed(this.dicts);
      this.dicts.forEach((dictItem) => {
        if (dictItem.items !== undefined && dictItem.source?.mode !== 'reference') {
          localDictTypes.add(dictItem.dictType);
        }
      });
      // 三态保留：undefined 跟随模块，[] 显式不使用
      this.styleSetIds = Array.isArray(data.styleSetIds) ? data.styleSetIds.map(String) : undefined;
      this.mainElements = normalized.elements;
      // 存量条目内嵌整棵子树，加载时剥离一次：结构唯一来源是 elements 树，首次保存即落库为扁平结构。
      this.mainElementsMap = normalized.elementsMap;
      this.overlays = normalized.overlays;
      this.activeLayerId = null;
      this.elements = this.mainElements;
      this.elementsMap = this.mainElementsMap;
      // 顺序有讲究：先请求配置 / 变量，再同步数据源；队列发请求时才读它们，反之首屏会用上一个页面的配置。
      // RendererRoot 同序，运行时与编辑器必须一致。
      useDataStore().setRequestConfig(this.config?.props || {});
      const variableStore = useVariableStore();
      // 重置基准随整页重建，运行时 values 可保留历史值；defaults 只认这份定义快照。
      variableStore.seedDefaults(this.variables);
      variableStore.syncVariables(this.variables);
      // 引用解析登记为自动加载队列的 gate：落定（最多 10s）后再发请求，变量与 wire 字段才是最新；
      // 渲染器不调用 setPageData，不会卡住队列。
      useDataStore().setAutoLoadGate(
        this._resolveReferences().catch((error) => {
          console.warn('[PageStore] 引用解析失败，自动加载按当前快照继续:', error);
        }),
      );
      useDataStore().syncApis(this.apis);
    },

    setApis(apis: Record<string, ApiDefinition>) {
      this.apis = normalizeApiDefinitions(apis);
      useDataStore().syncApis(this.apis);
    },

    /** PageInterface 保存的唯一入口；存完必须显式重放，否则新拦截器对已加载数据源不生效。 */
    upsertApi(api: ApiDefinition) {
      if (!this.apis) this.apis = {};
      this.apis[api.id] = api;
      const dataStore = useDataStore();
      dataStore.syncApis(this.apis);
      if (dataStore.states[api.id]) void dataStore.reloadWithRequestArgs(api.id);
    },

    removeApi(id: string) {
      if (this.apis) delete this.apis[id];
      useDataStore().syncApis(this.apis);
    },

    /** 拖拽排序：重建对象以保持插入顺序，并同步 dataStore */
    reorderApi(from: number, to: number) {
      if (!this.apis) return;
      const ids = Object.keys(this.apis);
      if (ids.length < 2) return;
      const [id] = ids.splice(from, 1);
      ids.splice(to, 0, id);
      const next: Record<string, ApiDefinition> = {};
      ids.forEach((key) => (next[key] = this.apis![key]));
      this.apis = next;
      useDataStore().syncApis(this.apis);
    },

    setVariables(variables: PageVariable[]) {
      this.variables = asArray<PageVariable>(variables);
      // 整批变量同步同样重建重置基准（渲染器走这里，编辑器走 setPageData）
      const variableStore = useVariableStore();
      variableStore.seedDefaults(this.variables);
      variableStore.syncVariables(this.variables);
    },

    /** 三态写入：undefined / null 跟随模块、[] 不使用、string[] 覆盖（后端把 null 当跟随模块） */
    setPageStyleSetIds(styleSetIds?: string[] | null) {
      this.styleSetIds = styleSetIds == null ? undefined : styleSetIds.map(String);
    },

    upsertVariable(variable: PageVariable) {
      if (!this.variables) this.variables = [];
      const index = this.variables.findIndex((variableItem) => variableItem.name === variable.name);
      if (index >= 0) this.variables[index] = variable;
      else this.variables.push(variable);
      const variableStore = useVariableStore();
      // 显式编辑变量 → 刷新重置基准；运行时值保留到用户触发重置
      variableStore.setDefault(variable.name, variable.defaultValue);
      variableStore.syncVariables(this.variables);
    },

    removeVariable(name: string) {
      if (this.variables) this.variables = this.variables.filter((variableItem) => variableItem.name !== name);
      const variableStore = useVariableStore();
      variableStore.removeDefault(name);
      variableStore.syncVariables(this.variables);
    },

    reorderVariable(from: number, to: number) {
      if (!this.variables || this.variables.length < 2) return;
      const [moved] = this.variables.splice(from, 1);
      this.variables.splice(to, 0, moved);
      useVariableStore().syncVariables(this.variables);
    },

    upsertDict(dict: PageDictRef) {
      if (!this.dicts) this.dicts = [];
      const index = this.dicts.findIndex((dictItem) => dictItem.dictType === dict.dictType);
      if (index >= 0) this.dicts[index] = dict;
      else this.dicts.push(dict);
      // 本地 / 快照字典：条目立即进运行时 store，画布与预览无需刷新
      const dictStore = useDictStore();
      if (dict.items !== undefined && dict.source?.mode !== 'reference') {
        dictStore.setItems(dict.dictType, dict.items);
        localDictTypes.add(dict.dictType);
      } else {
        // 引用模式：立即按来源模块解析一次，否则导入后画布没有条目
        void dictStore.resolveReferences([dict]);
      }
    },

    removeDict(dictType: string) {
      const removed = this.dicts?.find((dictItem) => dictItem.dictType === dictType);
      if (this.dicts) this.dicts = this.dicts.filter((dictItem) => dictItem.dictType !== dictType);
      // 本地 / 快照字典状态只属于本页，删除时一并清掉；引用模式交给运行时缓存
      if (removed?.items !== undefined) {
        useDictStore().remove(dictType);
        localDictTypes.delete(dictType);
      }
    },

    reorderDict(from: number, to: number) {
      if (!this.dicts || this.dicts.length < 2) return;
      const [moved] = this.dicts.splice(from, 1);
      this.dicts.splice(to, 0, moved);
    },

    /** 写模块详情到 runtime；唯一来源 `GET /modules/detail`，页面归属未定时本模块即归属模块。 */
    setModuleContext(moduleId: string, detail: ModuleContext) {
      const id = String(moduleId);
      const dataStore = useDataStore();
      dataStore.setModuleInterceptors(id, detail.interceptors);
      dataStore.setModuleEnvs(id, detail.envs);
      moduleNames.set(id, detail.name ?? null);
      // 样式集 id 按模块缓存；后端没给该字段时保留已有值，别冲成空
      if (Array.isArray(detail.styleSetIds)) {
        moduleStyleSetIdsByModule.value = {
          ...moduleStyleSetIdsByModule.value,
          [id]: detail.styleSetIds.map(String),
        };
      }
      moduleContextLoaded.add(id);
      if (detail.slug || detail.code) this.moduleSlug = detail.slug || detail.code || null;
      if (!this.moduleId) {
        this.moduleId = id;
        this.moduleName = detail.name ?? null;
        dataStore.setPageModule(id);
      } else if (String(this.moduleId) === id) {
        this.moduleName = detail.name ?? null;
      }
    },

    /** 拉模块详情（纯取数）；同模块并发共享一次请求，结算即清、不缓存，失败返回 null。 */
    async fetchModuleContext(moduleId: string): Promise<ModuleContext | null> {
      const id = String(moduleId);
      const pending = moduleContextRequests.get(id);
      if (pending) return pending;
      const request = (async (): Promise<ModuleContext | null> => {
        try {
          // storeRequestClient 已解信封，成功即模块对象
          const detail = await storeRequestClient.get<ModuleContext | null>('/modules/detail', { params: { id } });
          if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return null;
          return detail;
        } catch (error) {
          console.warn(`[PageStore] 模块详情解析失败 (module=${id}):`, error);
          return null;
        } finally {
          moduleContextRequests.delete(id);
        }
      })();
      moduleContextRequests.set(id, request);
      return request;
    },

    /** 拉详情并写 runtime；失败不清已有配置，成功后记入 moduleContextLoaded。 */
    async refreshModuleContext(moduleId: string): Promise<ModuleContext | null> {
      const detail = await this.fetchModuleContext(moduleId);
      if (detail) this.setModuleContext(moduleId, detail);
      return detail;
    },

    /** 解析 dicts/variables/apis 的 reference 项，用模块最新数据覆盖页面快照；异步不阻塞渲染 */
    async _resolveReferences() {
      const isReference = (source?: ImportSource) => source?.mode === 'reference' && source?.moduleId;

      // 页面归属模块的 L1 / envs 兜底拉取（调用方通常已 await 过）。不 await：别挡住后续解析。
      if (this.moduleId) {
        const pageModuleId = String(this.moduleId);
        if (!moduleContextLoaded.has(pageModuleId)) void this.refreshModuleContext(pageModuleId);
      }

      // 字典引用交给 dictStore 解析；这里不过滤 isReference —— 存量「纯引用但无来源模块」的项
      // 也要收敛 loading，由 dictStore 兜底扫描。
      const pendingDicts = asArray<PageDictRef>(this.dicts).filter(
        (dictItem) => dictItem.items === undefined || dictItem.source?.mode === 'reference',
      );
      if (pendingDicts.length) {
        await useDictStore().resolveReferences(pendingDicts);
      }

      const referencedVariables = asArray<PageVariable>(this.variables).filter((variableItem) =>
        isReference(variableItem.source),
      );
      if (referencedVariables.length) {
        const variableStore = useVariableStore();
        const byModule = new Map<string, PageVariable[]>();
        referencedVariables.forEach((variableItem) => {
          const sourceModuleId = variableItem.source!.moduleId;
          if (!byModule.has(sourceModuleId)) byModule.set(sourceModuleId, []);
          byModule.get(sourceModuleId)!.push(variableItem);
        });
        // 按模块并行；变量阶段必须整体结束再进数据源 —— 自动加载请求会读 variableStore.values。
        await Promise.all(
          [...byModule].map(async ([moduleId, variables]) => {
            try {
              const body = await storeRequestClient.post<{ list?: any[] }>('/variables/list', {
                moduleIds: [moduleId],
                status: 'enabled',
                page: 1,
                pageSize: 100,
              });
              const list: any[] = body?.list || [];
              variables.forEach((variableItem) => {
                // 切页 / 重载后，旧页面在途回包不能写进新页；不在当前变量数组中即已过代。
                if (!(this.variables || []).includes(variableItem)) return;
                const remote = list.find((record: any) => record.code === variableItem.name);
                if (remote) {
                  // 定义 / 运行时值 / 重置基准各持独立副本：共用对象会被运行时按路径写值原地污染 defaultValue。
                  variableItem.defaultValue = cloneDeep(remote.value);
                  variableItem.type = remote.valueType;
                  variableItem.description = remote.description || '';
                  // 引用变量以模块最新值为准，必须显式覆盖运行时值，否则 gate 落定后的 {{ vars.x }} 仍是旧快照。
                  // 模块里写的是表达式（如近 7 天）时，运行时值求值一次，基准仍留原文，重置才能重算。
                  variableStore.setValue(
                    variableItem.name,
                    resolveVariableDefault(remote.value, buildDefaultValueContext(variableStore.values)),
                  );
                  variableStore.setDefault(variableItem.name, remote.value);
                }
              });
            } catch (error) {
              console.error(`[PageStore] 变量引用解析失败 (module=${moduleId}):`, error);
            }
          }),
        );
        variableStore.syncVariables(this.variables);
      }

      const referencedApis = Object.values(this.apis || {}).filter((apiItem) => isReference(apiItem.source));
      if (referencedApis.length) {
        const dataStore = useDataStore();
        const byModule = new Map<string, ApiDefinition[]>();
        referencedApis.forEach((apiItem) => {
          const sourceModuleId = apiItem.source!.moduleId;
          if (!byModule.has(sourceModuleId)) byModule.set(sourceModuleId, []);
          byModule.get(sourceModuleId)!.push(apiItem);
        });
        await Promise.all(
          [...byModule].map(async ([moduleId, apis]) => {
            // 模块 L1 + envs → dataStore（data.ts 按 moduleId 查）；失败仅 warn，无配置时行为不变。
            if (!moduleContextLoaded.has(moduleId)) await this.refreshModuleContext(moduleId);
            try {
              const body = await storeRequestClient.post<{ list?: any[] }>('/dataSources/list', {
                moduleIds: [moduleId],
                status: 'enabled',
                page: 1,
                pageSize: 100,
              });
              const list: any[] = body?.list || [];
              apis.forEach((apiItem) => {
                // 两侧必须 String() 后再比：后端 id 是 integer，页面 apiId 是 string，
                // 直接 === 永远不匹配且无报错。
                const remote = list.find((record: any) => String(record.id) === String(apiItem.id));
                if (remote) {
                  // 入参/出参等 wire 字段跟随模块；契约、interceptorAfter、requestArgs、autoLoadParams、
                  // autoLoadElementId、variableWrites 属页面本地，与 source 一起保留，不能被模块快照冲掉。
                  const savedSource = apiItem.source;
                  const savedContract = apiItem.contract;
                  const savedAfter = apiItem.interceptorAfter;
                  const savedRequestArgs = apiItem.requestArgs;
                  const savedAutoLoadParams = apiItem.autoLoadParams;
                  const savedAutoLoadElementId = apiItem.autoLoadElementId;
                  const savedVariableWrites = apiItem.variableWrites;
                  Object.assign(apiItem, remote, {
                    source: savedSource,
                    contract: savedContract,
                    interceptorAfter: savedAfter,
                    requestArgs: savedRequestArgs,
                    autoLoadParams: savedAutoLoadParams,
                    autoLoadElementId: savedAutoLoadElementId,
                    variableWrites: savedVariableWrites,
                  });
                }
              });
            } catch (error) {
              console.error(`[PageStore] 数据源引用解析失败 (module=${moduleId}):`, error);
            }
          }),
        );
        dataStore.syncApis(this.apis || {});
      }
    },

    /** 刷新模块侧数据：先失效模块详情缓存，再重跑 `_resolveReferences`。 */
    async refreshModuleData(): Promise<void> {
      const moduleIds = new Set<string>();
      if (this.moduleId) moduleIds.add(String(this.moduleId));
      const collect = (source?: ImportSource) => {
        if (source?.mode === 'reference' && source.moduleId) moduleIds.add(String(source.moduleId));
      };
      asArray<PageVariable>(this.variables).forEach((variableItem) => collect(variableItem.source));
      asArray<PageDictRef>(this.dicts).forEach((dictItem) => collect(dictItem.source));
      Object.values(this.apis || {}).forEach((apiItem) => collect(apiItem.source));
      moduleIds.forEach((moduleId) => moduleContextLoaded.delete(moduleId));
      // 页面模块详情必须等落定：样式集关联只在它返回里，调用方紧接着刷目录才能拿到新 id
      if (this.moduleId) await this.refreshModuleContext(String(this.moduleId));
      await this._resolveReferences();
    },

    setPageName(name: string) {
      this.pageName = name;
    },

    /** 整份替换页面级配置（导入 / 应用整页草稿）：请求配置必须跟着换，autoLoad 才按新 env 发 */
    setPageConfig(config: unknown) {
      this.config = resolvePageConfig(config);
      useDataStore().setRequestConfig(this.config.props);
    },

    /** 整批替换页面字典：先清掉旧本地条目，避免运行时 store 残留上一份字典 */
    setDicts(dicts: PageDictRef[]) {
      this.dicts = asArray<PageDictRef>(dicts);
      const dictStore = useDictStore();
      localDictTypes.forEach((dictType) => dictStore.remove(dictType));
      localDictTypes.clear();
      // seed 先占 loading 占位：否则 ensureLoaded 会拿 /dicts/list 的第一条覆盖正确结果
      dictStore.seed(this.dicts);
      this.dicts.forEach((dictItem) => {
        if (dictItem.items !== undefined && dictItem.source?.mode !== 'reference') {
          localDictTypes.add(dictItem.dictType);
        }
      });
    },

    /** L2 拦截器 / env 变更必须重放已加载数据源；apiPrefix 逐字符触发、不重放。 */
    setConfigProps(partial: PageConfigProps) {
      const previousProps = this.config.props;
      this.config.props = { ...previousProps, ...partial };
      const dataStore = useDataStore();
      dataStore.setRequestConfig(this.config.props);
      const interceptorsChanged = 'interceptors' in partial && partial.interceptors !== previousProps?.interceptors;
      const envChanged = 'env' in partial && partial.env !== previousProps?.env;
      if (interceptorsChanged || envChanged) dataStore.reloadLoaded();
    },

    setPageStyle(payload: { scopeCss?: string; scopeStyle?: CSSProperties; style?: CSSProperties }) {
      if (payload.scopeCss !== undefined) this.config.scopeCss = payload.scopeCss;
      if (payload.scopeStyle !== undefined) this.config.scopeStyle = payload.scopeStyle;
      if (payload.style !== undefined) this.config.style = payload.style;
    },

    /** 子应用服务开关 / 集成默认值；随页面 schema 落库，不影响运行中的请求 */
    /**
     * 设置访问路径：写 `config.props.path`，随页面保存一起提交（后端保存时校验并落库）。
     * 空串 = 取消路径配置，回到只能用 `/<pageId>` 访问。
     */
    setPagePath(next: string | null) {
      const normalized = next && next.trim() ? next.trim() : '';
      if (normalized === (this.config?.props?.path ?? '')) return;
      this.setConfigProps({ path: normalized });
    },

    /** 当前访问路径（元信息在 config.props 里；`/pages/detail` 不回读它，用列表接口） */
    pagePath(): string {
      const value = this.config?.props?.path;
      return typeof value === 'string' ? value.trim() : '';
    },

    setMicroAppConfig(partial: Partial<PageMicroAppConfig>) {
      this.config.microApp = { ...(this.config.microApp ?? { enabled: false }), ...partial };
    },
  },
});
