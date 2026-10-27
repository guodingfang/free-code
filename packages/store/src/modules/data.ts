import { defineStore } from 'pinia';
import { nextTick, reactive } from 'vue';
import {
  DEFAULT_ENV,
  isEnvKey,
  type AfterRequestRule,
  type ApiArgMode,
  type ApiDefinition,
  type ApiState,
  type BeforeRequestRule,
  type EnvKey,
  type ModuleEnvConfig,
  type RequestInterceptors,
  type VariableWriteRule,
} from '@free-code/types';
import {
  HttpClient,
  evaluateExpression,
  localStorageReader,
  resolveExpressions,
  sessionStorageReader,
} from '@free-code/utils';
import { get, toPath } from 'lodash-es';
import { useVariableStore } from './variable';
import { applyAfter, applyBefore } from './interceptors';
import type { PendingRequest } from './interceptors';
import { mergeSpreadArgs } from '../utils/apiArgs';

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
  /** 模块级全局拦截器（L1，key=moduleId；pageStore 带入，详见 effectiveInterceptors） */
  moduleInterceptors: Record<string, RequestInterceptors | undefined>;
  /**
   * 模块多环境配置（key=moduleId；来自 `GET /modules/detail` 的 `envs`）。
   * 当前生效环境的 apiPrefix/baseUrl/timeout/headers 在 assembleRequest 里参与组包。
   */
  moduleEnvs: Record<string, Partial<Record<EnvKey, ModuleEnvConfig>> | undefined>;
  /**
   * 当前页面的归属模块（L1 的默认来源）。
   * 自建接口用它取 L1；reference 数据源优先用自己 source.moduleId（可能来自别的模块）。
   */
  pageModuleId?: string;
}

/**
 * 当前生效环境：页面显式 env > 构建期 VITE_ENV > dev。
 * resolveEnvUrl 与拦截器表达式（buildRuleContext.env）共用这一口径 ——
 * 两处各自读 VITE_ENV 时，页面「默认」与 dev 回落容易对不上。
 */
export function resolveActiveEnv(explicit?: string): string {
  const buildEnv = typeof import.meta !== 'undefined' ? (import.meta as any)?.env?.VITE_ENV : undefined;
  return explicit || buildEnv || DEFAULT_ENV;
}

/**
 * 取当前环境下的模块配置。
 *
 * **不做跨环境回退**：prd 配了但字段为空（真实数据里 stg/pre/prd 就是空对象）时按「未配置」
 * 处理，而不是借用 dev 的大屏地址 —— 否则发到生产的请求会被悄悄改去开发机。
 */
function resolveModuleEnv(
  envs: Partial<Record<EnvKey, ModuleEnvConfig>> | undefined,
  explicit?: string,
): ModuleEnvConfig | undefined {
  if (!envs) return undefined;
  const activeEnv = resolveActiveEnv(explicit);
  return envs[isEnvKey(activeEnv) ? activeEnv : DEFAULT_ENV];
}

/**
 * 按模块环境配置把请求地址映射到目标服务：`/api/xxx` + `{ apiPrefix: '/api', baseUrl: 'http://host/api' }`
 * → `http://host/api/xxx`。
 *
 * 只有 **apiPrefix 命中（整段或层级边界）** 才改写：模块里没配前缀、后缀不吻合、url 本身是绝对地址
 * 的情况一律原样返回，继续走页面 apiPrefix / 构建期代理这套既有规则。
 * 匹配按 `/` 边界，避免 `/api` 把 `/apixxx` 也吞掉。
 */
function applyModuleEnvUrl(url: string, envConfig?: ModuleEnvConfig): string {
  if (!url || !envConfig?.apiPrefix || !envConfig.baseUrl) return url;
  const prefix = envConfig.apiPrefix.replace(/\/+$/, '');
  if (!prefix) return url;
  if (url !== prefix && !url.startsWith(`${prefix}/`)) return url;
  const base = envConfig.baseUrl.replace(/\/+$/, '');
  return base + url.slice(prefix.length);
}

/** 当前请求的模块归属：reference 数据源用它自己的模块；自建接口用页面的归属模块 */
function resolveRequestModuleId(pageModuleId: string | undefined, definition: ApiDefinition): string | undefined {
  if (definition.source?.mode === 'reference' && definition.source.moduleId) return definition.source.moduleId;
  return pageModuleId;
}

/**
 * autoLoad 队列的调度状态（模块级，不参与 store state / 页面 JSON）。
 *
 * - `scheduled`：本次 flush 已经排过一次「挂载后执行」。同一 tick 里 setPageData / upsertApi /
 *   reorderApi 可能连着调 syncApis，没有它就会叠出多条队列。
 * - `running`：队列正在按顺序 await 接口。此时又同步来新定义 / 新顺序时只置 `dirty`，
 *   由当前这轮循环收尾时再补跑一轮，避免两轮队列并发发请求。
 */
let autoLoadScheduled = false;
let autoLoadRunning = false;
let autoLoadDirty = false;

/**
 * autoLoad 等待页面引用解析的上限（ms）。
 * 页面含引用变量 / 引用数据源时，队列必须等它们落定再发，否则参数与接口地址都可能是旧快照；
 * 超时按当前快照降级发出，避免网络问题卡住首屏。
 */
const AUTO_LOAD_GATE_TIMEOUT = 10_000;

/**
 * 页面引用解析任务（`pageStore.setPageData` 登记，渲染器不登记 → 队列立即执行）。
 * 等待方 settle 后清空，且只清自己等待的那个任务：等待期间可能已切页并登记了新任务。
 */
let autoLoadGate: Promise<unknown> | null = null;

/** 强制重放标记：编辑器「应用页面 JSON」用，跳过 states 幂等，仍走 gate + 串行队列 */
let autoLoadForce = false;

/**
 * elementId → 挂载引用计数（只记录，不进 store state / 页面 JSON）。
 *
 * 挂载型自动加载（definition.autoLoadElementId）要等对应组件挂载后才能请求；计数而不是 Set，
 * 是因为同一元素可能同时出现在画布与预览、或被 KeepAlive 重复挂载 —— 卸载其中一个不能让
 * 「另一个还挂着」的元素被当成已卸载。计数只影响队列的过滤条件，是否已加载仍看 states。
 */
const mountedElements = new Map<string, number>();

/** 依据当前环境在多环境 url 中选取（stg/pre/prd），未匹配回退 url（dev 与未知值都走基础地址） */
function resolveEnvUrl(definition: ApiDefinition, env?: string): string {
  const activeEnv = resolveActiveEnv(env);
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
    moduleEnvs: {},
  }),
  actions: {
    /**
     * 同步数据源定义（由 pageStore 调用）。
     *
     * autoLoad 的数据源**不在这里直接发请求**：先登记定义，等本轮渲染 / 挂载结束后再按
     * 页面接口顺序串行触发（见 scheduleAutoLoad）。调用点通常落在页面数据同步、组件 setup
     * 或 onMounted 里，此刻请求配置 / 变量 / 模块环境可能才刚写入 —— 让这一轮先落地，
     * 首屏组件拿到的定义和请求上下文才是同一份。
     */
    syncApis(apis: Record<string, ApiDefinition> | undefined) {
      this.definitions = apis || {};
      this.scheduleAutoLoad();
    },

    /**
     * 安排一次自动加载：等当前渲染 / 挂载的 flush 结束（nextTick）后，按页面接口的排序顺序
     * **串行**加载全部 autoLoad 数据源。
     *
     * 语义上等同于 Vue 项目里在 onMounted 之后依次 `await` 每个接口，而不是在同步循环里
     * 一次性并发发出去：多个自动加载接口的发起顺序 = 页面接口面板里的排序顺序
     *（`pageStore.reorderApi` 重建 apis 对象时保持的插入顺序）。
     *
     * 队列是 store 级单例：同一 tick 内多次调用只排一次；队列跑动中又有新的同步（新增 / 排序 /
     * 换页）时只置 dirty，等当前接口收尾后按最新顺序补跑一轮。已加载的（states 里有键）直接
     * 跳过，与 ensureLoaded 的幂等口径一致。
     */
    scheduleAutoLoad() {
      if (autoLoadScheduled) return;
      autoLoadScheduled = true;
      void nextTick()
        .then(() => {
          autoLoadScheduled = false;
          return this.drainAutoLoad();
        })
        .catch((error) => console.error('[DataEngine] 自动加载队列执行失败:', error));
    },

    /**
     * 某个 autoLoad 定义此刻是否该由队列发出。
     *
     * - states 有键 = 本页面会话已加载过（失败也算），不再重复请求；
     * - 绑定组件的定义要等该组件挂载；悬空 / 尚未挂载都跳过（不回退成页面级加载）；
     * - force 由编辑器「应用页面 JSON」使用，忽略上面两条，全量重放。
     *
     * drainAutoLoad 在等 gate 前后各调一次：gate 期间改绑、卸载、事件 callApi / upsertApi
     * 都可能让结果变化。
     */
    shouldAutoLoad(apiId: string, force: boolean): boolean {
      const definition = this.definitions[apiId];
      if (!definition?.autoLoad) return false;
      if (!force && this.states[apiId]) return false;
      const elementId = definition.autoLoadElementId?.trim();
      if (!force && elementId && !mountedElements.has(elementId)) return false;
      return true;
    },

    /**
     * 元素挂载通知（只由渲染层的 vnode 钩子调用）：记引用计数，并让队列再跑一轮。
     * 不直接发请求 —— 挂载型与页面级共用同一条串行队列，顺序与 gate 语义都保持一致。
     */
    markElementMounted(elementId: string) {
      if (!elementId) return;
      mountedElements.set(elementId, (mountedElements.get(elementId) ?? 0) + 1);
      this.scheduleAutoLoad();
    },

    /** 元素卸载通知：计数归零才删除；不调度队列（卸载只会减少待加载项） */
    markElementUnmounted(elementId: string) {
      const count = mountedElements.get(elementId);
      if (count === undefined) return;
      if (count <= 1) mountedElements.delete(elementId);
      else mountedElements.set(elementId, count - 1);
    },

    /**
     * 按顺序串行消费 autoLoad 队列（只由 scheduleAutoLoad 调度，不对外单独调用）。
     *
     * 每个接口发送前先等页面引用解析落定（最多 10s），再由 load 统一求值接口级请求参数
     * （definition.requestArgs）—— 串行保证后面的接口能读到前面接口写入的 states / vars。
     */
    async drainAutoLoad(): Promise<void> {
      if (autoLoadRunning) {
        autoLoadDirty = true;
        return;
      }
      autoLoadRunning = true;
      try {
        do {
          autoLoadDirty = false;
          // 每轮重新取顺序：拖拽排序 / 新增接口都会重建 definitions，队列跟着最新顺序走
          const force = autoLoadForce;
          autoLoadForce = false;
          const apiIds = Object.keys(this.definitions);
          for (const apiId of apiIds) {
            if (!this.shouldAutoLoad(apiId, force)) continue;
            // 每个接口发送前再等一次：队列运行中切页 / 登记新 gate 时也能等到
            await this.waitAutoLoadGate();
            // gate 期间可能改绑 / 卸载 / 被事件 callApi 或 upsertApi 抢先加载，按最新状态复查
            if (!this.shouldAutoLoad(apiId, force)) continue;
            // 接口级参数（requestArgs）在 load 内统一求值合并
            await this.load(apiId);
          }
        } while (autoLoadDirty);
      } finally {
        autoLoadRunning = false;
      }
    },

    /**
     * 登记页面引用解析任务（只由 pageStore.setPageData 调用）。
     * 自动加载队列在发请求前等待它，保证引用变量的值与引用数据源的 wire 字段已是最新。
     */
    setAutoLoadGate(task?: Promise<unknown> | null) {
      autoLoadGate = task ?? null;
    },

    /**
     * 等待页面引用解析落定：任务失败 / 超过 10s 都降级继续，绝不阻断队列。
     * settle 后清空自己等待的任务；等待期间若已切页登记了新任务，保留新任务。
     */
    async waitAutoLoadGate(): Promise<void> {
      const gate = autoLoadGate;
      if (!gate) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          gate.catch((error) => {
            console.warn('[DataEngine] 引用解析失败，自动加载按当前快照继续:', error);
          }),
          new Promise<void>((resolve) => {
            timer = setTimeout(() => {
              console.warn(`[DataEngine] 引用解析超过 ${AUTO_LOAD_GATE_TIMEOUT}ms，自动加载按当前快照继续`);
              resolve();
            }, AUTO_LOAD_GATE_TIMEOUT);
          }),
        ]);
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        if (autoLoadGate === gate) autoLoadGate = null;
      }
    },

    /**
     * 接口级请求参数（唯一来源）：`requestArgs`（新）/ `autoLoadParams`（存量）→ 求值 + 展开对象合并。
     *
     * 求值发生在**每次请求发出前**（串行队列里，后面的接口能读到前面接口写入的
     * states / vars）。求值失败不阻断请求：告警后按「无接口级参数」发出，
     * definition.params / body 的静态基础值仍然生效。
     */
    resolveRequestArgs(definition: ApiDefinition): {
      args?: Record<string, any>;
      argModes?: Record<string, ApiArgMode>;
    } | null {
      if (definition.sourceType !== 'api') return null;
      const raw = definition.requestArgs ?? definition.autoLoadParams;
      if (!raw) return null;
      try {
        const evaluated = resolveExpressions(raw, buildExpressionContext(this.states));
        return mergeSpreadArgs(evaluated);
      } catch (error) {
        console.warn(
          `[DataEngine] 数据源 ${definition.name || definition.id} 请求参数求值失败，已忽略接口级参数:`,
          error,
        );
        return null;
      }
    },

    /**
     * 强制重放单个数据源：接口级参数由 load 统一求值合并，这里只负责等页面引用解析 gate。
     * 事件动作不要走这里（事件有自己的动作链与上下文）。
     */
    async reloadWithRequestArgs(apiId: string): Promise<void> {
      await this.waitAutoLoadGate();
      if (!this.definitions[apiId]) return;
      return this.load(apiId);
    },

    /** 强制重放全部 autoLoad 数据源（编辑器应用页面 JSON 用）：跳过 states 幂等，仍走 gate + 串行队列 */
    forceAutoLoad() {
      autoLoadForce = true;
      this.scheduleAutoLoad();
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

    /** 同步某模块的全局拦截器（L1；模块顶层单个 Object，不区分环境；传 undefined 表示清空） */
    setModuleInterceptors(moduleId: string, interceptors?: RequestInterceptors) {
      this.moduleInterceptors[moduleId] = interceptors;
    },

    /** 同步某模块的多环境配置（来自 `GET /modules/detail` 的 `envs`；传 undefined 表示清空） */
    setModuleEnvs(moduleId: string, envs?: Partial<Record<EnvKey, ModuleEnvConfig>>) {
      this.moduleEnvs[moduleId] = envs || {};
    },

    /** 当前页面归属模块：决定自建接口用哪一份 L1（换页时必须重置，避免沿用上一页的模块） */
    setPageModule(moduleId?: string) {
      this.pageModuleId = moduleId;
    },

    /**
     * 幂等加载：已有状态则跳过（多组件引用同一 apiId 共享状态，不重复请求）。
     *
     * autoLoad 的数据源即使先被组件侧（FreeRender / EditorFreeRender）点到，也交给自动加载
     * 队列，不在这里直接发：首屏这批接口的唯一入口必须是队列，否则组件树的遍历顺序会盖过
     * 页面接口顺序，还可能抢在请求配置 / 变量 / 模块环境写入之前发出去。
     * 带显式参数的调用（事件动作传参）仍立即加载 —— 那不是页面初始化，不该排队。
     */
    ensureLoaded(apiId: string, params?: Record<string, any>): Promise<void> {
      if (this.states[apiId]) return Promise.resolve();
      if (this.definitions[apiId]?.autoLoad && params === undefined) {
        this.scheduleAutoLoad();
        return Promise.resolve();
      }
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
        // 接口级参数（requestArgs）由 load 统一求值，重放时自动带上
        if (this.definitions[apiId]) void this.reloadWithRequestArgs(apiId);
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

      // 接口级请求参数是唯一来源：发请求前求值并合并。调用点显式传入的参数仍然优先，
      // 以兼容存量页面（事件动作里还留着旧的 args，UI 已不再提供编辑入口）。
      const requestArgs = this.resolveRequestArgs(definition);
      const mergedParams = requestArgs ? { ...(requestArgs.args || {}), ...(params || {}) } : params;
      const mergedArgModes = requestArgs ? { ...(requestArgs.argModes || {}), ...(argModes || {}) } : argModes;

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
            const result = await this.dispatch(definition, mergedParams, mergedArgModes);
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
        // 支持字段级映射（variableWrites，可多条）；旧的 writeToVariable/variableName 等价于
        // 唯一一条「整体写入」规则。独立 try/catch：变量写入失败不能污染 apiState.error。
        const writeRules: VariableWriteRule[] = definition.variableWrites?.length
          ? definition.variableWrites
          : definition.writeToVariable && definition.variableName?.trim()
            ? [{ variable: definition.variableName.trim() }]
            : [];
        if (writeRules.length && finalData !== undefined) {
          const variableStore = useVariableStore();
          writeRules.forEach((rule) => {
            const variable = (rule.variable || '').trim();
            if (!variable) return;
            try {
              // source 留空 = 整个 data；target 留空 = 覆盖整个变量
              const value = rule.source ? get(finalData, rule.source) : finalData;
              // 源字段缺失（undefined）不覆盖：宁可不写，也不要把变量已有值冲成 undefined
              if (value === undefined) return;
              const targetPath = rule.target ? toPath(rule.target) : [];
              variableStore.setValue(targetPath.length ? [variable, ...targetPath] : variable, value);
            } catch (error) {
              console.warn(`[DataEngine] 变量写入失败 (${variable}${rule.target ? `.${rule.target}` : ''}):`, error);
            }
          });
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

      // 模块环境配置（当前环境那一份）：url 前缀映射 / timeout / headers 都来自这里。
      // 未配置（当前环境是空对象、或页面没有归属模块）时完全退回页面级配置，行为与过去一致。
      const requestModuleId = resolveRequestModuleId(this.pageModuleId, definition);
      const moduleEnv = resolveModuleEnv(requestModuleId ? this.moduleEnvs[requestModuleId] : undefined, config.env);

      return {
        url: applyModuleEnvUrl(resolveEnvUrl(definition, config.env), moduleEnv),
        // 模块把 url 映射成绝对地址后 baseURL 不再参与拼接（axios 对绝对 url 直接忽略）；
        // 页面 apiPrefix 仍保留，作为「模块没配这个环境」时的回退。
        baseURL: config.apiPrefix || undefined,
        timeout: moduleEnv?.timeout || config.timeout || undefined,
        method,
        // 模块环境请求头在前、接口自定义头在后：接口层写的同键覆盖模块默认值
        headers: { ...(moduleEnv?.headers || {}), ...(definition.headers || {}) },
        params: query,
        data: isBodyMethod ? body : definition.body,
      };
    },

    /** 组装某定义的生效拦截链（Koa 洋葱：L1模块 → L2页面 → L3接口；after 反向折返） */
    effectiveInterceptors(definition: ApiDefinition): { before: BeforeRequestRule[]; after: AfterRequestRule[] } {
      // L1 来源：reference 数据源用它自己的模块；自建接口用页面的归属模块
      //（与 assembleRequest 的模块归属同源，moduleEnvs 也按这个口径取）
      const moduleId = resolveRequestModuleId(this.pageModuleId, definition);
      const moduleChain = moduleId ? this.moduleInterceptors[moduleId] : undefined;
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
      // env 与 resolveEnvUrl 同口径：页面显式选择 > 构建期 VITE_ENV > 'dev'
      //（valueByEnv 的槽位选择也读这里的 env）。
      return { ...buildExpressionContext(this.states), env: resolveActiveEnv(this.requestConfig.env) };
    },

    /** 清理（切页时重置） */
    clear() {
      this.states = {};
      this.definitions = {};
      this.moduleInterceptors = {};
      this.moduleEnvs = {};
      this.pageModuleId = undefined;
      autoLoadGate = null;
      autoLoadForce = false;
      mountedElements.clear();
    },
  },
});
