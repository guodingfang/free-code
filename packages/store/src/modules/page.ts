import { defineStore } from 'pinia';
import {
  ComponentType,
  ApiDefinition,
  EventType,
  ComItemType,
  PageVariable,
  PageConfigProps,
  PageDictRef,
} from '@free-code/types';
import type { ImportSource } from '@free-code/types';
import { HttpClient } from '@free-code/utils';
import type { CSSProperties } from 'vue';
import { useDataStore } from './data';
import { useVariableStore } from './variable';
import { useDictStore } from './dict';

export interface PageState {
  pageId: string;
  pageName: string;
  /** 归属模块（页面加载时从 schema 带入，供「从模块数据源导入」默认筛选） */
  moduleId?: string | null;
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
  elements: ComItemType[];
  elementsMap: { [key: string]: ComponentType };
}

export const usePageStore = defineStore('page', {
  state: (): PageState => {
    return {
      pageId: '',
      pageName: '',
      preview_img: '',
      config: {
        props: {},
        style: {},
        scopeCss: '',
        scopeStyle: {},
        events: [],
        api: {
          sourceType: 'json',
          id: '',
          source: {},
          sourceField: '',
        },
      },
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
      this.preview_img = data.preview_img;
      this.config = data.config;
      this.events = data.events;
      this.apis = data.apis;
      this.variables = data.variables || [];
      this.dicts = data.dicts || [];
      this.elements = data.elements;
      this.elementsMap = data.elementsMap;
      useDataStore().syncApis(this.apis);
      useVariableStore().syncVariables(this.variables);
      useDataStore().setRequestConfig(this.config?.props || {});
      // 引用模式：从模块 API 拉取最新数据覆盖
      this._resolveReferences();
    },

    setApis(apis: Record<string, ApiDefinition>) {
      this.apis = apis;
      useDataStore().syncApis(this.apis);
    },

    upsertApi(api: ApiDefinition) {
      if (!this.apis) this.apis = {};
      this.apis[api.id] = api;
      useDataStore().syncApis(this.apis);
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
      ids.forEach((k) => (next[k] = this.apis![k]));
      this.apis = next;
      useDataStore().syncApis(this.apis);
    },

    setVariables(variables: PageVariable[]) {
      this.variables = variables;
      useVariableStore().syncVariables(this.variables);
    },

    upsertVariable(variable: PageVariable) {
      if (!this.variables) this.variables = [];
      const idx = this.variables.findIndex((v) => v.name === variable.name);
      if (idx >= 0) this.variables[idx] = variable;
      else this.variables.push(variable);
      useVariableStore().syncVariables(this.variables);
    },

    removeVariable(name: string) {
      if (this.variables) this.variables = this.variables.filter((v) => v.name !== name);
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
      const idx = this.dicts.findIndex((d) => d.dictType === dict.dictType);
      if (idx >= 0) this.dicts[idx] = dict;
      else this.dicts.push(dict);
    },

    removeDict(dictType: string) {
      if (this.dicts) this.dicts = this.dicts.filter((d) => d.dictType !== dictType);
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
      const isRef = (s?: ImportSource) => s?.mode === 'reference' && s?.moduleId;

      // —— 字典引用：按 moduleId 分组拉取，写入 dictStore ——
      const refDicts = (this.dicts || []).filter((d) => isRef(d.source));
      if (refDicts.length) {
        const dictStore = useDictStore();
        const byModule = new Map<string, PageDictRef[]>();
        refDicts.forEach((d) => {
          const mid = d.source!.moduleId;
          if (!byModule.has(mid)) byModule.set(mid, []);
          byModule.get(mid)!.push(d);
        });
        for (const [moduleId, dicts] of byModule) {
          try {
            const res: any = await HttpClient.post('/dicts/list', { moduleId, page: 1, pageSize: 200 });
            const body = res?.data ?? res;
            const list: any[] = body?.data?.list || [];
            dicts.forEach((d) => {
              const remote = list.find((r: any) => r.dictType === d.dictType);
              if (remote?.items) {
                // 强制覆盖（引用模式以模块为准）
                const st = dictStore.dicts[d.dictType];
                if (st) {
                  st.items = remote.items;
                } else {
                  dictStore.dicts[d.dictType] = { items: remote.items, loading: false, error: undefined } as any;
                }
              }
            });
          } catch (e) {
            console.error(`[PageStore] 字典引用解析失败 (module=${moduleId}):`, e);
          }
        }
      }

      // —— 变量引用：按 moduleId 分组拉取，更新 defaultValue 并重同步 ——
      const refVars = (this.variables || []).filter((v) => isRef(v.source));
      if (refVars.length) {
        const variableStore = useVariableStore();
        const byModule = new Map<string, PageVariable[]>();
        refVars.forEach((v) => {
          const mid = v.source!.moduleId;
          if (!byModule.has(mid)) byModule.set(mid, []);
          byModule.get(mid)!.push(v);
        });
        for (const [moduleId, vars] of byModule) {
          try {
            const res: any = await HttpClient.post('/variables/list', {
              moduleId,
              status: 'enabled',
              page: 1,
              pageSize: 100,
            });
            const body = res?.data ?? res;
            const list: any[] = body?.data?.list || [];
            vars.forEach((v) => {
              const remote = list.find((r: any) => r.code === v.name);
              if (remote) {
                v.defaultValue = remote.value;
                v.type = remote.valueType;
                v.description = remote.description || '';
              }
            });
          } catch (e) {
            console.error(`[PageStore] 变量引用解析失败 (module=${moduleId}):`, e);
          }
        }
        // 重同步变量 store（更新 defaultValue 后刷新运行时值）
        variableStore.syncVariables(this.variables || []);
      }

      // —— 数据源引用：按 moduleId 分组拉取，更新 apis 定义并重同步 ——
      const refApis = Object.values(this.apis || {}).filter((a) => isRef(a.source));
      if (refApis.length) {
        const dataStore = useDataStore();
        const byModule = new Map<string, ApiDefinition[]>();
        refApis.forEach((a) => {
          const mid = a.source!.moduleId;
          if (!byModule.has(mid)) byModule.set(mid, []);
          byModule.get(mid)!.push(a);
        });
        for (const [moduleId, apis] of byModule) {
          try {
            // 模块 L1：拉取模块详情，按当前 env 取 env 块 interceptors → dataStore（data.ts 按 moduleId 查找）。
            // 失败仅 warn 不阻塞：无 L1 拦截器时行为与过去一致。
            try {
              const modRes: any = await HttpClient.get('/modules/detail', { params: { id: moduleId } });
              const modBody = modRes?.data ?? modRes;
              const mod = modBody?.data ?? modBody;
              const activeEnv = this.config?.props?.env || (import.meta as any)?.env?.VITE_ENV || 'dev';
              dataStore.setModuleInterceptors(moduleId, mod?.envs?.[activeEnv]?.interceptors);
            } catch (e) {
              console.warn(`[PageStore] 模块拦截器解析失败 (module=${moduleId}):`, e);
            }

            const res: any = await HttpClient.post('/dataSources/list', {
              moduleId,
              status: 'enabled',
              page: 1,
              pageSize: 100,
            });
            const body = res?.data ?? res;
            const list: any[] = body?.data?.list || [];
            apis.forEach((a) => {
              const remote = list.find((r: any) => r.id === a.id);
              if (remote) {
                // 引用模式字段归属：入参/出参等 wire 字段跟随模块最新覆盖（UI 对应只读）；
                // 但契约（VO/DTO）与本页追加后置（interceptorAfter）是页面本地维护——reference
                // 放开契约/叠加后置编辑后，保存的内容不能随每次解析被模块快照冲掉，故与 source 一起保留。
                const savedSource = a.source;
                const savedContract = a.contract;
                const savedAfter = a.interceptorAfter;
                Object.assign(a, remote, {
                  source: savedSource,
                  contract: savedContract,
                  interceptorAfter: savedAfter,
                });
              }
            });
          } catch (e) {
            console.error(`[PageStore] 数据源引用解析失败 (module=${moduleId}):`, e);
          }
        }
        // 重同步 dataStore（定义更新后重新加载）
        dataStore.syncApis(this.apis || {});
      }
    },

    setPageName(name: string) {
      this.pageName = name;
    },

    setConfigProps(partial: PageConfigProps) {
      this.config.props = { ...this.config.props, ...partial };
      useDataStore().setRequestConfig(this.config.props);
    },

    setPageStyle(payload: { scopeCss?: string; scopeStyle?: CSSProperties; style?: CSSProperties }) {
      if (payload.scopeCss !== undefined) this.config.scopeCss = payload.scopeCss;
      if (payload.scopeStyle !== undefined) this.config.scopeStyle = payload.scopeStyle;
      if (payload.style !== undefined) this.config.style = payload.style;
    },
  },
});
