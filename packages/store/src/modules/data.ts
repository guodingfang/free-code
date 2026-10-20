import { defineStore } from 'pinia';
import { reactive } from 'vue';
import type {
  AfterRequestRule,
  ApiDefinition,
  ApiState,
  BeforeRequestRule,
  RequestInterceptors,
} from '@free-code/types';
import { HttpClient, evaluateExpression, localStorageReader, sessionStorageReader } from '@free-code/utils';
import { get } from 'lodash-es';
import { useVariableStore } from './variable';
import { applyAfter, applyBefore } from './interceptors';
import type { PendingRequest } from './interceptors';

interface RequestConfig {
  apiPrefix?: string;
  env?: string;
  timeout?: number;
  /** 页面级全局请求拦截器（L2，来自 pageStore.config.props.interceptors） */
  interceptors?: RequestInterceptors;
}

interface DataState {
  /** apiId → 运行时状态（响应式） */
  states: Record<string, ApiState>;
  /** apiId → 定义（由 pageStore 同步） */
  definitions: Record<string, ApiDefinition>;
  /** 请求配置（由 pageStore.config.props 同步） */
  requestConfig: RequestConfig;
  /** 模块级全局拦截器（L1，key=moduleId；仅 reference 生效，pageStore 引用解析时带入） */
  moduleInterceptors: Record<string, RequestInterceptors | undefined>;
}

/** 依据当前环境在多环境 url 中选取（stg/pre/prd），未匹配回退 url */
function resolveEnvUrl(definition: ApiDefinition, env?: string): string {
  const activeEnv = env || (typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined);
  const map: Record<string, string | undefined> = {
    stg: definition.stgApi,
    pre: definition.preApi,
    prd: definition.prdApi,
  };
  if (activeEnv && map[activeEnv]) return map[activeEnv] as string;
  return definition.url || '';
}

/** api 数据源是否配置了可请求端点（url 或任一环境地址）；无端点时只能依赖 mock 样例 */
function hasEndpoint(definition: ApiDefinition): boolean {
  return !!(definition.url || definition.stgApi || definition.preApi || definition.prdApi);
}

/** 解析响应包络：按 result 映射校验 code 并提取 data 字段 */
function parseResult(definition: ApiDefinition, raw: any): any {
  const { result } = definition;
  if (!result || !result.data) return raw;
  const code = get(raw, result.code);
  if (code !== undefined && result.codeValue !== undefined && code !== result.codeValue) {
    const message = result.msg ? get(raw, result.msg) : '接口返回失败';
    throw new Error(message ?? '接口返回失败');
  }
  return get(raw, result.data);
}

/**
 * 构建表达式上下文：{ apis, vars, sessionStorage, localStorage }
 *
 * 这是**全部组件侧表达式的唯一上下文来源** —— FreeRender 的 props 求值 / 数据转换管道
 * （resolveConfig）、expression 型数据源、拦截器规则（buildRuleContext 在此之上加 env）
 * 都走这里，所以 storage 只需要在这里挂一次。
 *
 * sessionStorage / localStorage 是只读 shim（见 @free-code/utils storage.ts），
 * 与浏览器同名同形但**不是**真全局；引擎不回落全局，因此不会误用到真的 sessionStorage。
 * 传的是惰性方法对象而非快照：读值永远是最新的，也不会在逐组件求值时遍历整个 storage。
 */
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  const apis: Record<string, any> = {};
  Object.entries(states).forEach(([id, apiState]) => {
    apis[id] = { data: apiState.data, loading: apiState.loading, error: apiState.error, rawData: apiState.rawData };
  });
  return {
    apis,
    vars: useVariableStore().values,
    sessionStorage: sessionStorageReader,
    localStorage: localStorageReader,
  };
}

export const useDataStore = defineStore('data', {
  state: (): DataState => ({
    states: {},
    definitions: {},
    requestConfig: {},
    moduleInterceptors: {},
  }),
  actions: {
    /**
     * 页面数据加载后调用：同步定义 + 触发 autoLoad。
     * 不重置 states，重复调用幂等。
     */
    syncApis(apis: Record<string, ApiDefinition> | undefined) {
      this.definitions = apis || {};
      Object.entries(this.definitions).forEach(([id, definition]) => {
        if (definition.autoLoad) this.ensureLoaded(id);
      });
    },

    /** 同步请求配置（apiPrefix/env/timeout/interceptors），由 pageStore 调用 */
    setRequestConfig(config?: RequestConfig) {
      this.requestConfig = {
        apiPrefix: config?.apiPrefix,
        env: config?.env,
        timeout: config?.timeout,
        interceptors: config?.interceptors,
      };
    },

    /** 同步某模块的全局拦截器（L1；由 pageStore 引用解析按 moduleId 带入；env 块缺失时传 undefined 清掉） */
    setModuleInterceptors(moduleId: string, interceptors?: RequestInterceptors) {
      this.moduleInterceptors[moduleId] = interceptors;
    },

    /** 幂等加载：已有状态则跳过（多组件引用同一 apiId 共享状态，不重复请求） */
    ensureLoaded(apiId: string, params?: Record<string, any>): Promise<void> {
      if (this.states[apiId]) return Promise.resolve();
      return this.load(apiId, params);
    },

    /** 强制重新加载（刷新/分页/搜索用） */
    reload(apiId: string, params?: Record<string, any>): Promise<void> {
      return this.load(apiId, params);
    },

    /**
     * 重放全部**已加载过**的数据源（页面级请求配置变更后调用）。
     *
     * 拦截链是在发请求那一刻现算的（`dispatch` → `effectiveInterceptors`），所以配置改了
     * 却不重放，就等于「配了但没有任何请求用过」——L2 页面级拦截器踩的就是这个坑
     * （与接口层那次同源，见 pageStore.upsertApi 的说明）。
     *
     * 只挑 `states` 里有键的那些：那是页面真在用、已经发过请求的数据源。没加载过的一律不碰，
     * 免得「改了一次配置」就凭空发出一堆页面本来不打算发的请求。
     */
    reloadLoaded() {
      Object.keys(this.states).forEach((apiId) => {
        if (this.definitions[apiId]) this.reload(apiId);
      });
    },

    /**
     * 核心加载：sourceType 分发，真实请求优先、失败回退 mock，包络解析，错误记录。
     * mockData 语义：注册中心/样例给前端的兜底数据——仅当 api 源未配置任何端点、
     * 或真实请求失败（后端未连通/未部署/业务失败）时才回退；避免事件/查询触发的
     * 加载永远被 mock 短路（不发请求、参数不生效，表现为「接口没被触发」）。
     *
     * 拦截器：仅 sourceType==='api'。前置（before）在真实请求前执行（见 dispatch），
     * 后置（after）对「最终将写入 apiState.data 的结果」（含无端点 mock / 失败回退 mock）统一加工。
     */
    async load(
      apiId: string,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<void> {
      const definition = this.definitions[apiId];
      if (!definition) {
        this.states[apiId] = { loading: false, data: undefined, rawData: undefined, error: `未找到数据源: ${apiId}` };
        return;
      }

      // 必须是 reactive 代理：后续 apiState.data/error/loading 赋值走 set trap 触发响应式，
      // 否则存进 states 的是原始对象，直接改 raw 不触发 → 数据就绪组件不自动渲染。
      const apiState: ApiState = reactive({ loading: true, data: undefined, rawData: undefined, error: undefined });
      this.states[apiId] = apiState;
      const effectiveInterceptors = this.effectiveInterceptors(definition);
      try {
        let finalData: any;
        let finalRaw: any;
        // api 源未配置任何端点：无法发请求，直接用 mock 样例（无 mock 则交给 dispatch 抛错上报）
        if (definition.sourceType === 'api' && !hasEndpoint(definition) && definition.mockData !== undefined) {
          finalData = definition.mockData;
          finalRaw = definition.mockData;
        } else {
          try {
            const result = await this.dispatch(definition, params, argModes);
            finalData = result.data;
            finalRaw = result.raw;
          } catch (error) {
            // 兜底：真实请求失败（网络 / HTTP / 业务码不符）→ 回退 mock 样例，数据视为就绪
            if (definition.mockData !== undefined) {
              console.warn(`[DataEngine] 数据源 ${definition.name || apiId} 请求失败，已回退 mock 样例:`, error);
              finalData = definition.mockData;
              finalRaw = definition.mockData;
            } else {
              throw error;
            }
          }
        }
        // 后置拦截器：对将写入 apiState.data 的结果统一加工（rawData 保持原始）
        if (definition.sourceType === 'api') {
          finalData = applyAfter(effectiveInterceptors.after, finalData, finalRaw, this.buildRuleContext());
        }
        apiState.data = finalData;
        apiState.rawData = finalRaw;
        // 返回数据写入页面变量：与组件消费到的数据同源（解信封 + 后置拦截器加工后）。
        // 独立 try/catch：变量写入失败不能污染 apiState.error。
        if (definition.writeToVariable && definition.variableName?.trim()) {
          try {
            if (finalData !== undefined) {
              useVariableStore().setValue(definition.variableName.trim(), finalData);
            }
          } catch (error) {
            console.warn(`[DataEngine] 变量写入失败 (${definition.variableName}):`, error);
          }
        }
        // TODO: tips.success 系统提示（避免 store 依赖 UI，后续在面板/动作层接入 ElMessage）
      } catch (error) {
        apiState.error = error;
        // TODO: tips.isError 时弹系统错误提示
        console.error(`[DataEngine] 数据源 ${definition.name || apiId} 加载失败:`, error);
      } finally {
        apiState.loading = false;
      }
    },

    /** 按 sourceType 分发，返回 { data: 解析后的数据体, raw: 原始响应 } */
    async dispatch(
      definition: ApiDefinition,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<{ data: any; raw: any }> {
      switch (definition.sourceType) {
        case 'static':
          return { data: definition.data, raw: definition.data };
        case 'expression':
          return {
            data: evaluateExpression(definition.expression || '', buildExpressionContext(this.states)),
            raw: undefined,
          };
        case 'database':
          throw new Error('database 数据源尚未实现');
        case 'api': {
          // 前置拦截器：组好请求后、真正发包前；mock/fail 短路则不发请求
          const pendingRequest = this.assembleRequest(definition, params, argModes);
          const effectiveInterceptors = this.effectiveInterceptors(definition);
          const short = applyBefore(effectiveInterceptors.before, pendingRequest, this.buildRuleContext());
          if (short) {
            if (short.kind === 'fail') {
              throw new Error(short.message || '接口被前置拦截器中止');
            }
            // mock 短路：value 直接作为成功 data（视为已就绪，raw 同 data）
            return { data: short.data, raw: short.data };
          }
          const response = await HttpClient.request(pendingRequest);
          const raw = response?.data ?? response;
          return { data: parseResult(definition, raw), raw };
        }
        default:
          throw new Error(`未知数据源类型: ${(definition as any).sourceType}`);
      }
    },

    /** 组出待发请求（不含拦截器加工）；url/baseURL/method 只读，headers/params/data/timeout 供 before 加工 */
    assembleRequest(
      definition: ApiDefinition,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): PendingRequest {
      const config = this.requestConfig;
      const method = (definition.method || 'GET').toUpperCase();
      const isBodyMethod = ['POST', 'PUT', 'DELETE'].includes(method);
      // 接口固定参数始终作为 query；事件参数按 argModes 归置，未显式指定的按方法默认（GET→query、POST→body）
      const query = { ...(definition.params || {}) };
      const modes = argModes || {};
      const bodyArgs: Record<string, any> = {};
      Object.entries(params || {}).forEach(([key, value]) => {
        if ((modes[key] || (isBodyMethod ? 'body' : 'query')) === 'body') bodyArgs[key] = value;
        else query[key] = value;
      });

      let body = definition.body;
      if (Object.keys(bodyArgs).length) {
        if (body && typeof body === 'object' && !Array.isArray(body)) {
          body = { ...body, ...bodyArgs }; // 对象 body 与 body 参数合并（参数优先）
        } else {
          body = bodyArgs; // 非对象 body（字符串/数组）→ body 参数整体作为请求体
        }
      }

      return {
        url: resolveEnvUrl(definition, config.env),
        baseURL: config.apiPrefix || undefined,
        timeout: config.timeout || undefined,
        method,
        headers: { ...(definition.headers || {}) },
        params: query,
        data: isBodyMethod ? body : definition.body,
      };
    },

    /** 组装某定义的生效拦截链（Koa 洋葱：L1模块 → L2页面 → L3接口；after 反向折返） */
    effectiveInterceptors(definition: ApiDefinition): { before: BeforeRequestRule[]; after: AfterRequestRule[] } {
      const moduleChain =
        definition.source?.mode === 'reference' && definition.source.moduleId
          ? this.moduleInterceptors[definition.source.moduleId]
          : undefined;
      const page = this.requestConfig.interceptors;
      const own = definition.interceptors;
      const overlay = definition.interceptorAfter;
      return {
        before: [...(moduleChain?.before ?? []), ...(page?.before ?? []), ...(own?.before ?? [])],
        after: [...(own?.after ?? []), ...(overlay ?? []), ...(page?.after ?? []), ...(moduleChain?.after ?? [])],
      };
    },

    /** 拦截器表达式基准 context：{ apis, vars, env } */
    buildRuleContext(): Record<string, any> {
      // env 与 resolveEnvUrl / pageStore._resolveReferences 同口径：页面显式选择 > 构建期 VITE_ENV > 'dev'。
      // 旧实现回落空串，导致编辑器预设「仅开发环境 (env=dev)」恒为 false —— 规则看着配好了却从不生效，
      // 而且没有任何提示（页面环境下拉里也没有 dev 可选项）。
      const buildEnv = typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined;
      return { ...buildExpressionContext(this.states), env: this.requestConfig.env || buildEnv || 'dev' };
    },

    /** 清理（切页时重置） */
    clear() {
      this.states = {};
      this.definitions = {};
      this.moduleInterceptors = {};
    },
  },
});
