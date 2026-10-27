import { defineStore } from 'pinia';
import {
  ComponentEntryType,
  ApiDefinition,
  EventType,
  ComItemType,
  PageVariable,
  PageConfigProps,
  PageDictRef,
  createDefaultPageConfig,
} from '@free-code/types';
import type { EnvKey, ImportSource, ModuleEnvConfig, RequestInterceptors } from '@free-code/types';
import { HttpClient } from '@free-code/utils';
import { cloneDeep } from 'lodash-es';
import { shallowRef } from 'vue';
import type { CSSProperties } from 'vue';
import { normalizeElementsMap } from './editor/cloneUtils';
import { useDataStore } from './data';
import { useVariableStore } from './variable';
import { useDictStore } from './dict';

export interface PageState {
  pageId: string;
  pageName: string;
  /** 归属模块（页面加载时从 schema 带入，供「从模块数据源导入」默认筛选） */
  moduleId?: string | null;
  /** 归属模块名称：取自 `GET /modules/detail`（页面详情不带模块数据），只读展示用；保存时不写回页面 JSON */
  moduleName?: string | null;
  preview_img: string;
  // 页面配置数据
  config: {
    props: PageConfigProps;
    // 页面综合样式(scopeCss + scopeStyle)
    style: CSSProperties;
    scopeCss: string;
    scopeStyle: CSSProperties;
    events: EventType[];
    api: {
      sourceType: 'json' | 'api';
      id: string;
      source: any;
      sourceField: string;
    };
  };
  events: Array<{ name: string; value: string }>;
  apis?: Record<string, ApiDefinition>;
  variables?: PageVariable[];
  /** 页面引用的字典列表 */
  dicts?: PageDictRef[];
  /**
   * 页面级样式集：undefined 跟随模块，[] 表示显式不使用，string[] 覆盖模块列表。
   * 不要归一成 [] —— 两者语义不同。
   */
  styleSetIds?: string[];
  elements: ComItemType[];
  elementsMap: { [key: string]: ComponentEntryType };
}

/**
 * 当前页面写进 dictStore 的本地 / 快照字典 key。
 * 模块级而非 store state：不能随页面 JSON 序列化；换页时用它清掉上一页的本地条目，
 * 避免上一页的同名 dictType 残留在运行时缓存里。
 */
const localDictTypes = new Set<string>();

/**
 * 已成功拉取过详情的模块（`GET /modules/detail`）。
 *
 * 模块的 L1 拦截器与多环境配置只从模块详情取（页面详情不再承载任何模块数据），
 * 所以「这个模块拉过没有」不能靠字段是否存在判断 —— 模块没有拦截器时字段就是 undefined，
 * 拿它当哨兵会让每个页面都把同一个请求再打一遍。
 */
const moduleContextLoaded = new Set<string>();

/** 模块详情里的名称缓存：预拉详情与 setPageData 谁先谁后都能拿到名字（页面详情不再带 moduleName） */
const moduleNames = new Map<string, string | null>();

/**
 * 模块关联的有序样式集 id（按 moduleId 缓存）。
 *
 * 刻意**不放进 `PageState`**：保存（`usePageActions.handleSave` 序列化 `$state`）与
 * PageData 面板的 JSON 基线都会把它写进页面 schema。这里按模块存，getter 按当前
 * `moduleId` 取 —— 先预取模块 B 再切页也能拿到，不依赖两次写的先后。
 */
const moduleStyleSetIdsByModule = shallowRef<Record<string, string[]>>({});

/**
 * 在途的模块详情请求（按 moduleId）。
 * 只做并发去重，**不缓存解析结果**：ApiDialog 打开时要拿 admin 最新配置；结算即删，
 * 下一次调用仍会真实请求。
 */
const moduleContextRequests = new Map<string, Promise<ModuleContext | null>>();

/** 模块详情里页面运行时真正消费的数据 */
export interface ModuleContext {
  name?: string | null;
  envs?: Partial<Record<EnvKey, ModuleEnvConfig>>;
  interceptors?: RequestInterceptors;
  /** 模块关联的样式集 id（后端 `ModuleVO.styleSetIds`，可能给 integer） */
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
      elements: [],
      elementsMap: {},
    };
  },
  getters: {
    /**
     * 页面归属模块关联的样式集 id（顺序跟模块配置）。
     * 模块详情还没拉到时返回空数组，拉到后由 `moduleStyleSetIdsByModule` 响应式更新。
     */
    moduleStyleSetIds(): string[] {
      const moduleId = this.moduleId ? String(this.moduleId) : '';
      return moduleId ? (moduleStyleSetIdsByModule.value[moduleId] ?? []) : [];
    },
  },
  actions: {
    /**
     * 运行时渲染器（RendererRoot）同步页面结构与元素配置。
     *
     * 与 setPageData 分开：渲染器不做引用解析、变量播种与自动加载排队（那些按 props 完成），
     * 这里只让「按 elementId 读写原始配置」的组件（如分页的页码 / 每页条数写回）
     * 在运行时也能拿到 config。传的是调用方持有的同一份对象引用：不复制、不归一，
     * 组件写回时上游页数据与渲染结果才会一起更新。
     */
    setElements(elements: ComItemType[], elementsMap: { [key: string]: ComponentEntryType }) {
      this.elements = elements;
      this.elementsMap = elementsMap;
    },

    setPageData(data: any) {
      this.pageId = data.pageId;
      this.pageName = data.pageName;
      // 页面详情**只提供归属关系**（moduleId），模块名称 / 拦截器 / 环境配置一律走 modules/detail
      //（见 refreshModuleContext）。调用方通常已经预拉过详情，名字从缓存取；没拉过先留空，
      // 由 _resolveReferences 补拉后回填，展示层会先退回模块 ID。
      const nextModuleId = data.moduleId ? String(data.moduleId) : null;
      this.moduleName = nextModuleId ? (moduleNames.get(nextModuleId) ?? null) : null;
      this.moduleId = data.moduleId;
      // 模块上下文必须在 syncApis 之前落进 dataStore：autoLoad 的数据源会在挂载后的下一个
      // tick 按页面接口顺序串行发出（data.ts 的 scheduleAutoLoad），请求地址映射（envs）/
      // 拦截链（L1）都是发请求那一刻现算的。调用方（编辑器 / 渲染器）加载时先 await 一次
      // refreshModuleContext；这里兜底同步归属模块，没拉过详情的模块交给 _resolveReferences 补拉。
      const dataStore = useDataStore();
      dataStore.setPageModule(this.moduleId ? String(this.moduleId) : undefined);
      this.preview_img = data.preview_img;
      this.config = data.config;
      this.events = data.events;
      this.apis = data.apis;
      this.variables = data.variables || [];
      this.dicts = data.dicts || [];
      // 页面字典先**同步**播种一遍：
      // - 本地 / 快照字典的条目随页面 JSON 存储，直接进运行时 store；
      // - 引用字典只占 loading 占位，条目交给 _resolveReferences 按来源模块解析。
      // 占位必须先于首帧渲染：FreeRender / 属性面板会对引用的 dictType 调 ensureLoaded，
      // 而 `/dicts/list` 没有 dictType 过滤条件 —— 不占位时它会拿回「列表第一条」把
      // 正确结果覆盖掉（表现就是刷新后导入的字典选项不对或为空）。
      const dictStore = useDictStore();
      localDictTypes.forEach((dictType) => dictStore.remove(dictType));
      localDictTypes.clear();
      dictStore.seed(this.dicts || []);
      (this.dicts || []).forEach((dictItem) => {
        if (dictItem.items !== undefined && dictItem.source?.mode !== 'reference') {
          localDictTypes.add(dictItem.dictType);
        }
      });
      // 三态保留：缺省 / null → undefined（跟随模块），[] → 显式不使用
      this.styleSetIds = Array.isArray(data.styleSetIds) ? data.styleSetIds.map(String) : undefined;
      this.elements = data.elements;
      // 存量页面的条目里内嵌着整棵子树（及 targetSlot 过程字段），加载时剥离一次：
      // 结构以 elements 树为唯一来源，首次保存即落库为扁平结构。
      this.elementsMap = normalizeElementsMap(data.elementsMap);
      // 顺序有讲究：**先**同步请求配置 / 变量，**再**同步数据源。
      // syncApis 只登记定义并排一个「挂载后按顺序加载」的队列（data.ts 的 scheduleAutoLoad），
      // 队列真正发请求时，assembleRequest 与拦截器表达式读的就是此刻写入的 requestConfig /
      // variableStore.values —— 反过来的话，首屏这批请求会拿不到本页的 apiPrefix / env /
      // timeout / 拦截器（典型表现：页面级 setHeader 配了 token，首屏请求却还是上一个页面的旧值）。
      // RendererRoot 里也是这个顺序，运行时与编辑器必须一致。
      useDataStore().setRequestConfig(this.config?.props || {});
      const variableStore = useVariableStore();
      // 重置基准随整页数据整体重建（切页清掉上一页残留），再补缺失的运行时值。
      // 两者分工：values 可以保留历史运行时值，defaults 永远只认这份定义快照。
      variableStore.seedDefaults(this.variables);
      variableStore.syncVariables(this.variables);
      // 引用解析先启动并登记为自动加载队列的 gate：队列在 nextTick 才跑，此刻 gate 已就位。
      // 等它落定（最多 10s）再发请求，引用变量的值与引用数据源的 wire 字段才是最新；
      // 渲染器不调用 setPageData，也不会登记 gate，队列不会被卡住。
      useDataStore().setAutoLoadGate(
        this._resolveReferences().catch((error) => {
          console.warn('[PageStore] 引用解析失败，自动加载按当前快照继续:', error);
        }),
      );
      useDataStore().syncApis(this.apis);
    },

    setApis(apis: Record<string, ApiDefinition>) {
      this.apis = apis;
      useDataStore().syncApis(this.apis);
    },

    /**
     * 新增 / 覆盖一个数据源定义（PageInterface 弹窗保存的唯一入口）。
     *
     * ⚠️ 存完必须**显式重放一次**，不能只靠 `syncApis`：`syncApis` 排的自动加载队列同样按
     * 幂等口径跳过已加载的数据源（`if (this.states[apiId]) continue`）—— 数据源早就加载过时
     * 直接跳过，请求不重发。表现就是「改了接口层拦截器（setHeader / setParam 这类前置规则），
     * 画布上什么都没变」，因为新规则压根没机会跑。
     *
     * `PageData` 面板的手工刷新早就踩过同一个坑并自己绕开了（`PageData/index.tsx` 里那句
     * 「ensureLoaded 对已存在状态幂等跳过，需强制 reload」），这里把它收进 store，
     * 免得每个调用点各绕一次。
     *
     * 重放语义：接口级请求参数（`requestArgs`）由 load 统一求值合并，任何接口重放都会带上。
     */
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

    /** 数据源拖拽排序（左栏 PageInterface）：重建对象保持插入顺序，同步 dataStore 定义 */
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
      this.variables = variables;
      // 整批变量同步同样重建重置基准（渲染器从这里进，编辑器走 setPageData）
      const variableStore = useVariableStore();
      variableStore.seedDefaults(this.variables);
      variableStore.syncVariables(this.variables);
    },

    /** 页面级样式集三态写入：undefined 跟随模块 / [] 不使用 / string[] 覆盖 */
    setPageStyleSetIds(styleSetIds?: string[]) {
      this.styleSetIds = styleSetIds === undefined ? undefined : styleSetIds.map(String);
    },

    upsertVariable(variable: PageVariable) {
      if (!this.variables) this.variables = [];
      const index = this.variables.findIndex((variableItem) => variableItem.name === variable.name);
      if (index >= 0) this.variables[index] = variable;
      else this.variables.push(variable);
      const variableStore = useVariableStore();
      // 显式编辑（或新增）变量 → 默认值变了，重置基准同步刷新；运行时值保持不变，直到用户触发重置
      variableStore.setDefault(variable.name, variable.defaultValue);
      variableStore.syncVariables(this.variables);
    },

    removeVariable(name: string) {
      if (this.variables) this.variables = this.variables.filter((variableItem) => variableItem.name !== name);
      const variableStore = useVariableStore();
      variableStore.removeDefault(name);
      variableStore.syncVariables(this.variables);
    },

    /** 变量拖拽排序（左栏 PageVar）：直接 splice 数组，同步 variableStore */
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
      // 本地 / 快照字典：条目立即进运行时 store，画布与预览无需刷新即可生效
      const dictStore = useDictStore();
      if (dict.items !== undefined && dict.source?.mode !== 'reference') {
        dictStore.setItems(dict.dictType, dict.items);
        localDictTypes.add(dict.dictType);
      } else {
        // 引用模式（从模块导入的默认选项）：立刻按来源模块解析一次，
        // 否则导入后画布没有条目，必须刷新（且还要能正确解析）才生效。
        void dictStore.resolveReferences([dict]);
      }
    },

    removeDict(dictType: string) {
      const removed = this.dicts?.find((dictItem) => dictItem.dictType === dictType);
      if (this.dicts) this.dicts = this.dicts.filter((dictItem) => dictItem.dictType !== dictType);
      // 本地 / 快照字典的状态只属于本页，删除时一并清掉；引用模式交给运行时缓存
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

    /**
     * 把模块详情写进运行时 store：L1 拦截器 + 多环境配置（+ 页面归属模块的名称）。
     *
     * 数据来源只有一个 —— `GET /modules/detail`。页面详情（`/pages/detail`）不再承载任何
     * 模块数据：`data.module` / `data.moduleName` 一律不读。
     *
     * 归属判断：
     * - 页面归属模块尚未确定（渲染器直接挂 RendererRoot 的场景）时，这份模块即页面归属模块；
     * - 页面归属模块已确定时，只有 id 相同才更新模块名称；reference 数据源带入的别的模块
     *   只写它自己的 L1 / envs，不改页面归属。
     *
     * 三个字段都**照实写入**（含 undefined）：调用方只在拿到有效模块对象后才走到这里，
     * 缺字段的意思是「这个模块没有配置」，不该保留旧值。
     */
    setModuleContext(moduleId: string, detail: ModuleContext) {
      const id = String(moduleId);
      const dataStore = useDataStore();
      dataStore.setModuleInterceptors(id, detail.interceptors);
      dataStore.setModuleEnvs(id, detail.envs);
      moduleNames.set(id, detail.name ?? null);
      // 样式集 id 按模块缓存；getter 按页面当前的 moduleId 取，所以「先预取 B、再切到页面 B」
      // 也能拿到。后端没给这个字段（老模块 / 部分响应）时保留已有值，别把配置冲成空。
      if (Array.isArray(detail.styleSetIds)) {
        moduleStyleSetIdsByModule.value = {
          ...moduleStyleSetIdsByModule.value,
          [id]: detail.styleSetIds.map(String),
        };
      }
      // 写进 store 即代表这份模块数据可用：引用解析不必再拉一次
      moduleContextLoaded.add(id);
      if (!this.moduleId) {
        this.moduleId = id;
        this.moduleName = detail.name ?? null;
        dataStore.setPageModule(id);
      } else if (String(this.moduleId) === id) {
        this.moduleName = detail.name ?? null;
      }
    },

    /**
     * 拉取模块详情（纯取数，不写 store）。
     *
     * 同一个模块的并发调用共享一次请求；结算即清标记 —— **不缓存解析结果**，
     * ApiDialog 打开时要能看到 admin 里刚改的 L1 / 环境配置。
     * 失败 / 业务失败（HTTP 200 + code≠0 + data=null）返回 `null`，由调用方决定是否写。
     */
    async fetchModuleContext(moduleId: string): Promise<ModuleContext | null> {
      const id = String(moduleId);
      const pending = moduleContextRequests.get(id);
      if (pending) return pending;
      const request = (async (): Promise<ModuleContext | null> => {
        try {
          const response: any = await HttpClient.get('/modules/detail', { params: { id } });
          // axios 响应 → 信封；若调用链已把信封拆掉，拿到的直接就是模块对象。
          // 用 `code + data` 两个键判断信封：ModuleVO 自己也有 code 字段，只看 code 会误判。
          const envelope = response?.data ?? response;
          const detail =
            envelope && typeof envelope === 'object' && 'code' in envelope && 'data' in envelope
              ? envelope.data
              : envelope;
          if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return null;
          return detail as ModuleContext;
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

    /**
     * 拉取模块详情并写入运行时 store（L1 拦截器 + 多环境配置 + 模块名称 + 样式集 id）。
     *
     * 调用时机：页面数据加载**之前**（编辑器 / 渲染器在 setPageData 前 await 一次），
     * 以及接口弹窗打开时（模块在 admin 里改完，编辑器不必整页刷新就能看到最新值）。
     * 拉过之后记进 `moduleContextLoaded`，同一模块不会在引用解析时被重复请求。
     *
     * 失败一律不写：不能把已有配置清掉还不报错。
     * 成功时**照实覆盖**（模块没配拦截器就写 undefined）—— 这里已经是模块数据的唯一权威来源。
     */
    async refreshModuleContext(moduleId: string): Promise<ModuleContext | null> {
      const detail = await this.fetchModuleContext(moduleId);
      if (detail) this.setModuleContext(moduleId, detail);
      return detail;
    },

    /**
     * 引用模式解析：扫描 dicts/variables/apis 中 source.mode==='reference' 的项，
     * 从模块 API 拉取最新数据覆盖页面快照。异步执行，不阻塞渲染。
     */
    async _resolveReferences() {
      const isReference = (source?: ImportSource) => source?.mode === 'reference' && source?.moduleId;

      // 页面归属模块的 L1 / 环境配置：调用方通常在 setPageData 前已 await 过详情，
      // 这里只兜底没拉过的模块（demo 页 / 直接调 setPageData 的场景）。
      // 不 await：别为一个兜底请求挡住字典 / 变量 / 数据源的解析。
      if (this.moduleId) {
        const pageModuleId = String(this.moduleId);
        if (!moduleContextLoaded.has(pageModuleId)) void this.refreshModuleContext(pageModuleId);
      }

      // —— 字典引用：交给 dictStore 按来源模块解析（/dicts/list 没有 dictType 过滤）——
      // 这里不按 `isReference` 过滤：存量页面可能有「纯引用但没有来源模块」的字典，
      // 它们同样需要收敛 loading，由 dictStore 走兜底扫描。
      const pendingDicts = (this.dicts || []).filter(
        (dictItem) => dictItem.items === undefined || dictItem.source?.mode === 'reference',
      );
      if (pendingDicts.length) {
        await useDictStore().resolveReferences(pendingDicts);
      }

      // —— 变量引用：按 moduleId 分组拉取，更新 defaultValue 并重同步 ——
      const referencedVariables = (this.variables || []).filter((variableItem) => isReference(variableItem.source));
      if (referencedVariables.length) {
        const variableStore = useVariableStore();
        const byModule = new Map<string, PageVariable[]>();
        referencedVariables.forEach((variableItem) => {
          const sourceModuleId = variableItem.source!.moduleId;
          if (!byModule.has(sourceModuleId)) byModule.set(sourceModuleId, []);
          byModule.get(sourceModuleId)!.push(variableItem);
        });
        // 按模块并行：各模块之间互不依赖；单个模块失败只影响它自己的变量（任务内 try/catch）。
        // 变量阶段必须整体结束再进数据源阶段 —— 自动加载队列里的请求会读 variableStore.values。
        await Promise.all(
          [...byModule].map(async ([moduleId, variables]) => {
            try {
              const response: any = await HttpClient.post('/variables/list', {
                moduleIds: [moduleId],
                status: 'enabled',
                page: 1,
                pageSize: 100,
              });
              const body = response?.data ?? response;
              const list: any[] = body?.data?.list || [];
              variables.forEach((variableItem) => {
                // 切页 / 重新加载后，旧页面在途解析的回包不能写进新页（定义、基准、运行时值都不行）。
                // variables 是发起解析时这一版页面变量数组里的对象，新页数组中不存在即代表已过代。
                if (!(this.variables || []).includes(variableItem)) return;
                const remote = list.find((record: any) => record.code === variableItem.name);
                if (remote) {
                  // 定义 / 运行时值 / 重置基准各持一份独立副本：共用同一个对象时，运行时按路径
                  // 写值（表单、接口出参、分页回写）会原地改掉 defaultValue —— 重置随即变成
                  // 「回到最新值」，保存页面还会把污染落库。
                  variableItem.defaultValue = cloneDeep(remote.value);
                  variableItem.type = remote.valueType;
                  variableItem.description = remote.description || '';
                  // 首帧已用快照 defaultValue 播种 values（syncVariables 只补 undefined），
                  // 引用变量以模块最新值为准：必须显式覆盖运行时值，否则 gate 落定后
                  // 自动加载参数里的 {{ vars.xxx }} 仍会读到旧快照。
                  variableStore.setValue(variableItem.name, cloneDeep(remote.value));
                  variableStore.setDefault(variableItem.name, remote.value);
                }
              });
            } catch (error) {
              console.error(`[PageStore] 变量引用解析失败 (module=${moduleId}):`, error);
            }
          }),
        );
        // 重同步变量 store（更新 defaultValue 后刷新运行时值）
        variableStore.syncVariables(this.variables || []);
      }

      // —— 数据源引用：按 moduleId 分组拉取，更新 apis 定义并重同步 ——
      const referencedApis = Object.values(this.apis || {}).filter((apiItem) => isReference(apiItem.source));
      if (referencedApis.length) {
        const dataStore = useDataStore();
        const byModule = new Map<string, ApiDefinition[]>();
        referencedApis.forEach((apiItem) => {
          const sourceModuleId = apiItem.source!.moduleId;
          if (!byModule.has(sourceModuleId)) byModule.set(sourceModuleId, []);
          byModule.get(sourceModuleId)!.push(apiItem);
        });
        // 按模块并行：模块详情（在途去重）与列表请求互不依赖。
        await Promise.all(
          [...byModule].map(async ([moduleId, apis]) => {
            // 模块 L1 + 多环境配置（同一份 modules/detail）→ dataStore（data.ts 按 moduleId 查找）。
            // 失败仅 warn 不阻塞：无 L1 / 无 envs 时行为与过去一致。
            if (!moduleContextLoaded.has(moduleId)) await this.refreshModuleContext(moduleId);
            try {
              const response: any = await HttpClient.post('/dataSources/list', {
                moduleIds: [moduleId],
                status: 'enabled',
                page: 1,
                pageSize: 100,
              });
              const body = response?.data ?? response;
              const list: any[] = body?.data?.list || [];
              apis.forEach((apiItem) => {
                // 两侧必须同型再比：`PgDataSource.id` 后端是 integer，而页面里存的 apiId 是 string
                // （旧数据从整数拷贝来的也可能还是 number）。直接用 === 永远匹配不上，
                // 结果就是「引用模式」的数据源定义永远不会跟随模块更新，且没有任何报错。
                const remote = list.find((record: any) => String(record.id) === String(apiItem.id));
                if (remote) {
                  // 引用模式字段归属：入参/出参等 wire 字段跟随模块最新覆盖（UI 对应只读）；
                  // 但契约（VO/DTO）、本页追加后置（interceptorAfter）、接口级请求参数（requestArgs，
                  // 存量字段 autoLoadParams）、挂载组件（autoLoadElementId）与出参写入变量规则
                  // （variableWrites，存量字段 writeToVariable / variableName）是页面本地维护 ——
                  // reference 保存的内容不能随每次解析被模块快照冲掉，故与 source 一起保留。
                  // requestArgs 绑定的是本页变量，autoLoadElementId 指向本页组件树，
                  // variableWrites 同时绑定本页变量与字段路径，模块即使返回同名字段也不采用。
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
        // 重同步 dataStore（定义更新后重新加载）
        dataStore.syncApis(this.apis || {});
      }
    },

    setPageName(name: string) {
      this.pageName = name;
    },

    /**
     * 页面级请求配置（apiPrefix / env / timeout / L2 拦截器）。
     *
     * ⚠️ 页面级(L2)拦截器或 env 变了，必须**重放已加载的数据源**：拦截链是发请求时才现算的
     * （`data.ts` 的 `dispatch` → `effectiveInterceptors`），不重放就不会有请求去用新规则，
     * 表现与接口层那次一模一样 —— 「规则配好了，画布上什么都没变、header 也没多东西」。
     *
     * 不在这里对 `apiPrefix` 做同样的事：它绑的是 input 的 `onInput`，逐字符触发，
     * 每敲一个键重放一轮请求不可接受（真要支持得先给那个输入加防抖）。`timeout` 则不需要重放，
     * 它只影响后续请求。
     */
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
  },
});
