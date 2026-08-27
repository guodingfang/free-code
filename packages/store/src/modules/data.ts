import { defineStore } from 'pinia';
import { reactive } from 'vue';
import type { ApiDefinition, ApiState } from '@free-code/types';
import { HttpClient, evaluateExpression } from '@free-code/utils';
import { get } from 'lodash-es';
import { useVariableStore } from './variable';

interface RequestConfig {
  apiPrefix?: string;
  env?: string;
  timeout?: number;
}

interface DataState {
  /** apiId → 运行时状态（响应式） */
  states: Record<string, ApiState>;
  /** apiId → 定义（由 pageStore 同步） */
  definitions: Record<string, ApiDefinition>;
  /** 请求配置（由 pageStore.config.props 同步） */
  requestConfig: RequestConfig;
}

/** 依据当前环境在多环境 url 中选取（stg/pre/prd），未匹配回退 url */
function resolveEnvUrl(def: ApiDefinition, env?: string): string {
  const activeEnv = env || (typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined);
  const map: Record<string, string | undefined> = { stg: def.stgApi, pre: def.preApi, prd: def.prdApi };
  if (activeEnv && map[activeEnv]) return map[activeEnv] as string;
  return def.url || '';
}

/** 解析响应包络：按 result 映射校验 code 并提取 data 字段 */
function parseResult(def: ApiDefinition, raw: any): any {
  const { result } = def;
  if (!result || !result.data) return raw;
  const code = get(raw, result.code);
  if (code !== undefined && result.codeValue !== undefined && code !== result.codeValue) {
    const msg = result.msg ? get(raw, result.msg) : '接口返回失败';
    throw new Error(msg ?? '接口返回失败');
  }
  return get(raw, result.data);
}

/** 构建表达式上下文：{ apis: { id: { data, loading, error, rawData } }, vars } */
export function buildExpressionContext(states: Record<string, ApiState>): Record<string, any> {
  const apis: Record<string, any> = {};
  Object.entries(states).forEach(([id, st]) => {
    apis[id] = { data: st.data, loading: st.loading, error: st.error, rawData: st.rawData };
  });
  return { apis, vars: useVariableStore().values };
}

export const useDataStore = defineStore('data', {
  state: (): DataState => ({
    states: {},
    definitions: {},
    requestConfig: {},
  }),
  actions: {
    /**
     * 页面数据加载后调用：同步定义 + 触发 autoLoad。
     * 不重置 states，重复调用幂等。
     */
    syncApis(apis: Record<string, ApiDefinition> | undefined) {
      this.definitions = apis || {};
      Object.entries(this.definitions).forEach(([id, def]) => {
        if (def.autoLoad) this.ensureLoaded(id);
      });
    },

    /** 同步请求配置（apiPrefix/env/timeout），由 pageStore 调用 */
    setRequestConfig(cfg?: RequestConfig) {
      this.requestConfig = {
        apiPrefix: cfg?.apiPrefix,
        env: cfg?.env,
        timeout: cfg?.timeout,
      };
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

    /** 核心加载：sourceType 分发，mock 优先，包络解析，错误记录 */
    async load(
      apiId: string,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<void> {
      const def = this.definitions[apiId];
      if (!def) {
        this.states[apiId] = { loading: false, data: undefined, rawData: undefined, error: `未找到数据源: ${apiId}` };
        return;
      }

      // 必须是 reactive 代理：后续 st.data/error/loading 赋值走 set trap 触发响应式，
      // 否则存进 states 的是原始对象，直接改 raw 不触发 → 数据就绪组件不自动渲染。
      const st: ApiState = reactive({ loading: true, data: undefined, rawData: undefined, error: undefined });
      this.states[apiId] = st;
      try {
        if (def.mockData !== undefined) {
          // mock 优先：便于联调/演示
          st.data = def.mockData;
          st.rawData = def.mockData;
        } else {
          const result = await this.dispatch(def, params, argModes);
          st.data = result.data;
          st.rawData = result.raw;
        }
        // TODO: tips.success 系统提示（避免 store 依赖 UI，后续在面板/动作层接入 ElMessage）
      } catch (e) {
        st.error = e;
        // TODO: tips.isError 时弹系统错误提示
        console.error(`[DataEngine] 数据源 ${def.name || apiId} 加载失败:`, e);
      } finally {
        st.loading = false;
      }
    },

    /** 按 sourceType 分发，返回 { data: 解析后的数据体, raw: 原始响应 } */
    async dispatch(
      def: ApiDefinition,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<{ data: any; raw: any }> {
      switch (def.sourceType) {
        case 'static':
          return { data: def.data, raw: def.data };
        case 'expression':
          return {
            data: evaluateExpression(def.expression || '', buildExpressionContext(this.states)),
            raw: undefined,
          };
        case 'database':
          throw new Error('database 数据源尚未实现');
        case 'api': {
          const raw = await this.fetchApi(def, params, argModes);
          return { data: parseResult(def, raw), raw };
        }
        default:
          throw new Error(`未知数据源类型: ${(def as any).sourceType}`);
      }
    },

    /** api 类型：发起请求，返回原始响应（包络解析交给 dispatch） */
    async fetchApi(
      def: ApiDefinition,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<any> {
      const cfg = this.requestConfig;
      const method = (def.method || 'GET').toUpperCase();
      const isBodyMethod = ['POST', 'PUT', 'DELETE'].includes(method);
      // 接口固定参数始终作为 query；事件参数按 argModes 归置，未显式指定的按方法默认（GET→query、POST→body）
      const query = { ...(def.params || {}) };
      const modes = argModes || {};
      const bodyArgs: Record<string, any> = {};
      Object.entries(params || {}).forEach(([k, v]) => {
        if ((modes[k] || (isBodyMethod ? 'body' : 'query')) === 'body') bodyArgs[k] = v;
        else query[k] = v;
      });

      let body = def.body;
      if (Object.keys(bodyArgs).length) {
        if (body && typeof body === 'object' && !Array.isArray(body)) {
          body = { ...body, ...bodyArgs }; // 对象 body 与 body 参数合并（参数优先）
        } else {
          body = bodyArgs; // 非对象 body（字符串/数组）→ body 参数整体作为请求体
        }
      }

      const response = await HttpClient.request({
        url: resolveEnvUrl(def, cfg.env),
        baseURL: cfg.apiPrefix || undefined,
        timeout: cfg.timeout || undefined,
        method,
        headers: def.headers,
        params: query,
        data: isBodyMethod ? body : def.body,
      });
      return response?.data ?? response;
    },

    /** 清理（切页时重置） */
    clear() {
      this.states = {};
      this.definitions = {};
    },
  },
});
