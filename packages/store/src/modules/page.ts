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
import type { ImportSource } from '@free-code/types';
import { HttpClient } from '@free-code/utils';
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
  /** 归属模块名称：后端按 moduleId 派生返回，只读展示用；保存时不写回页面 JSON */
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
  actions: {
    setPageData(data: any) {
      this.pageId = data.pageId;
      this.pageName = data.pageName;
      this.moduleId = data.moduleId;
      this.moduleName = data.moduleName ?? null;
      this.preview_img = data.preview_img;
      this.config = data.config;
      this.events = data.events;
      this.apis = data.apis;
      this.variables = data.variables || [];
      this.dicts = data.dicts || [];
      // 页面本地 / 快照字典：条目随页面 JSON 存储，先写入 dictStore。
      // FreeRender 随后对引用的 dictType 调 ensureLoaded 时会因状态已存在而跳过请求；
      // reference 模式不在这里写，交给 _resolveReferences 以模块数据为准覆盖。
      const dictStore = useDictStore();
      localDictTypes.forEach((dictType) => dictStore.remove(dictType));
      localDictTypes.clear();
      (this.dicts || []).forEach((dictItem) => {
        if (dictItem.items !== undefined && dictItem.source?.mode !== 'reference') {
          dictStore.setItems(dictItem.dictType, dictItem.items);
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
      // syncApis 会对 autoLoad 的数据源立即发请求，而 assembleRequest 与拦截器表达式
      // 都是在这一刻读 dataStore.requestConfig / variableStore.values 的 —— 反过来的话，
      // 首屏这批请求会拿不到本页的 apiPrefix / env / timeout / 拦截器（典型表现：页面级
      // setHeader 配了 token，首屏请求却还是上一个页面的旧值或干脆没有）。
      // RendererRoot 里也是这个顺序，运行时与编辑器必须一致。
      useDataStore().setRequestConfig(this.config?.props || {});
      useVariableStore().syncVariables(this.variables);
      useDataStore().syncApis(this.apis);
      // 引用模式：从模块 API 拉取最新数据覆盖
      this._resolveReferences();
    },

    setApis(apis: Record<string, ApiDefinition>) {
      this.apis = apis;
      useDataStore().syncApis(this.apis);
    },

    /**
     * 新增 / 覆盖一个数据源定义（PageInterface 弹窗保存的唯一入口）。
     *
     * ⚠️ 存完必须**显式重放一次**，不能只靠 `syncApis`：`syncApis` 对 autoLoad 的数据源走
     * `ensureLoaded`，而它是幂等的（`if (this.states[apiId]) return`）—— 数据源早就加载过时
     * 直接跳过，请求不重发。表现就是「改了接口层拦截器（setHeader / setParam 这类前置规则），
     * 画布上什么都没变」，因为新规则压根没机会跑。
     *
     * `PageData` 面板的手工刷新早就踩过同一个坑并自己绕开了（`PageData/index.tsx` 里那句
     * 「ensureLoaded 对已存在状态幂等跳过，需强制 reload」），这里把它收进 store，
     * 免得每个调用点各绕一次。
     *
     * 重放不带参数：今天 `ensureLoaded` / `reload` 的调用点（FreeRender / EditorFreeRender /
     * PageData）都不传参，所以不会丢查询条件。将来若有带参加载，得先记住上次的 args 再重放。
     */
    upsertApi(api: ApiDefinition) {
      if (!this.apis) this.apis = {};
      this.apis[api.id] = api;
      const dataStore = useDataStore();
      dataStore.syncApis(this.apis);
      if (dataStore.states[api.id]) dataStore.reload(api.id);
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
      useVariableStore().syncVariables(this.variables);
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
      useVariableStore().syncVariables(this.variables);
    },

    removeVariable(name: string) {
      if (this.variables) this.variables = this.variables.filter((variableItem) => variableItem.name !== name);
      useVariableStore().syncVariables(this.variables);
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
      if (dict.items !== undefined) {
        useDictStore().setItems(dict.dictType, dict.items);
        localDictTypes.add(dict.dictType);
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
     * 引用模式解析：扫描 dicts/variables/apis 中 source.mode==='reference' 的项，
     * 从模块 API 拉取最新数据覆盖页面快照。异步执行，不阻塞渲染。
     */
    async _resolveReferences() {
      const isReference = (source?: ImportSource) => source?.mode === 'reference' && source?.moduleId;

      // —— 字典引用：按 moduleId 分组拉取，写入 dictStore ——
      const referencedDicts = (this.dicts || []).filter((dictItem) => isReference(dictItem.source));
      if (referencedDicts.length) {
        const dictStore = useDictStore();
        const byModule = new Map<string, PageDictRef[]>();
        referencedDicts.forEach((dictItem) => {
          const sourceModuleId = dictItem.source!.moduleId;
          if (!byModule.has(sourceModuleId)) byModule.set(sourceModuleId, []);
          byModule.get(sourceModuleId)!.push(dictItem);
        });
        for (const [moduleId, dicts] of byModule) {
          try {
            const response: any = await HttpClient.post('/dicts/list', { moduleId, page: 1, pageSize: 200 });
            const body = response?.data ?? response;
            const list: any[] = body?.data?.list || [];
            dicts.forEach((dictItem) => {
              const remote = list.find((record: any) => record.dictType === dictItem.dictType);
              if (remote?.items) {
                // 强制覆盖（引用模式以模块为准）
                const dictState = dictStore.dicts[dictItem.dictType];
                if (dictState) {
                  dictState.items = remote.items;
                } else {
                  dictStore.dicts[dictItem.dictType] = { items: remote.items, loading: false, error: undefined } as any;
                }
              }
            });
          } catch (error) {
            console.error(`[PageStore] 字典引用解析失败 (module=${moduleId}):`, error);
          }
        }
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
        for (const [moduleId, variables] of byModule) {
          try {
            const response: any = await HttpClient.post('/variables/list', {
              moduleId,
              status: 'enabled',
              page: 1,
              pageSize: 100,
            });
            const body = response?.data ?? response;
            const list: any[] = body?.data?.list || [];
            variables.forEach((variableItem) => {
              const remote = list.find((record: any) => record.code === variableItem.name);
              if (remote) {
                variableItem.defaultValue = remote.value;
                variableItem.type = remote.valueType;
                variableItem.description = remote.description || '';
              }
            });
          } catch (error) {
            console.error(`[PageStore] 变量引用解析失败 (module=${moduleId}):`, error);
          }
        }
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
        for (const [moduleId, apis] of byModule) {
          try {
            // 模块 L1：拉取模块详情，按当前 env 取 env 块 interceptors → dataStore（data.ts 按 moduleId 查找）。
            // 失败仅 warn 不阻塞：无 L1 拦截器时行为与过去一致。
            try {
              const moduleResponse: any = await HttpClient.get('/modules/detail', { params: { id: moduleId } });
              const moduleBody = moduleResponse?.data ?? moduleResponse;
              const moduleDetail = moduleBody?.data ?? moduleBody;
              const activeEnv = this.config?.props?.env || (import.meta as any)?.env?.VITE_ENV || 'dev';
              dataStore.setModuleInterceptors(moduleId, moduleDetail?.envs?.[activeEnv]?.interceptors);
            } catch (error) {
              console.warn(`[PageStore] 模块拦截器解析失败 (module=${moduleId}):`, error);
            }

            const response: any = await HttpClient.post('/dataSources/list', {
              moduleId,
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
                // 但契约（VO/DTO）与本页追加后置（interceptorAfter）是页面本地维护——reference
                // 放开契约/叠加后置编辑后，保存的内容不能随每次解析被模块快照冲掉，故与 source 一起保留。
                const savedSource = apiItem.source;
                const savedContract = apiItem.contract;
                const savedAfter = apiItem.interceptorAfter;
                Object.assign(apiItem, remote, {
                  source: savedSource,
                  contract: savedContract,
                  interceptorAfter: savedAfter,
                });
              }
            });
          } catch (error) {
            console.error(`[PageStore] 数据源引用解析失败 (module=${moduleId}):`, error);
          }
        }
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
