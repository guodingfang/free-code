import { defineStore } from 'pinia';
import { reactive } from 'vue';
import {
  type ApiDefinition,
  type ApiState,
  type RuntimeSelfCheckProbe,
  type RuntimeSelfCheckProbeEvent,
} from '@free-code/types';
import { evaluateExpression } from '@free-code/utils';
import { applyAfter } from './interceptors';
import { createAutoLoadQueue } from './data/autoLoadQueue';
import { buildExpressionContext, buildRuleContext as createRuleContext } from './data/expressionContext';
import { evaluateRequestArgs } from './data/requestArgs';
import { applyVariableWrites } from './data/variableWrites';
import {
  executeApiRequest,
  selectInterceptors,
  type ModuleInterceptors,
  type ModuleEnvs,
  type RequestConfig,
} from './data/requestPipeline';

interface DataState {
  /** apiId → 运行时状态（响应式） */
  states: Record<string, ApiState>;
  /** apiId → 定义（由 pageStore 同步） */
  definitions: Record<string, ApiDefinition>;
  /** 请求配置（由 pageStore.config.props 同步） */
  requestConfig: RequestConfig;
  /** 模块级全局拦截器（L1，key=moduleId；pageStore 带入，详见 requestPipeline.ts 的 selectInterceptors） */
  moduleInterceptors: ModuleInterceptors;
  /**
   * 模块多环境配置（key=moduleId；来自 `GET /modules/detail` 的 `envs`）。
   * 当前生效环境的 apiPrefix/baseUrl/timeout/headers 在 requestPipeline.ts 的 assembleRequest
   * 里参与组包。
   */
  moduleEnvs: ModuleEnvs;
  /**
   * 当前页面的归属模块（L1 的默认来源）。
   * 自建接口用它取 L1；reference 数据源优先用自己 source.moduleId（可能来自别的模块）。
   */
  pageModuleId?: string;
  /**
   * 运行时自检探针：非空时 `load` 会把每次加载与变量写入的结果记进来。
   * 只有编辑器发起自检时才会被创建，平时恒为 null，不影响正常加载路径。
   */
  runtimeSelfCheck: RuntimeSelfCheckProbe | null;
}

/**
 * autoLoad 队列（调度标志 / 引用解析 gate / 挂载计数）封在 `data/autoLoadQueue.ts`；
 * 这里只提供宿主读取 —— 队列每次调度都现读最新的 definitions / states。
 */
const autoLoadQueue = createAutoLoadQueue(() => useDataStore());

export const useDataStore = defineStore('data', {
  state: (): DataState => ({
    states: {},
    definitions: {},
    requestConfig: {},
    moduleInterceptors: {},
    moduleEnvs: {},
    runtimeSelfCheck: null,
  }),
  actions: {
    /**
     * 同步数据源定义（由 pageStore 调用）。
     *
     * autoLoad 的数据源**不在这里直接发请求**：先登记定义，等本轮渲染 / 挂载结束后再按
     * 页面接口顺序串行触发（见 data/autoLoadQueue.ts）。调用点通常落在页面数据同步、组件
     * setup 或 onMounted 里，此刻请求配置 / 变量 / 模块环境可能才刚写入 —— 让这一轮先落地，
     * 首屏组件拿到的定义和请求上下文才是同一份。
     */
    syncApis(apis: Record<string, ApiDefinition> | undefined) {
      this.definitions = apis || {};
      this.scheduleAutoLoad();
    },

    /** 安排一次自动加载（nextTick 后按页面接口顺序串行消费队列，见 data/autoLoadQueue.ts） */
    scheduleAutoLoad() {
      autoLoadQueue.schedule();
    },

    /**
     * 元素挂载通知（只由渲染层的 vnode 钩子调用）：记引用计数，并让队列再跑一轮。
     * 不直接发请求 —— 挂载型与页面级共用同一条串行队列，顺序与 gate 语义都保持一致。
     */
    markElementMounted(elementId: string) {
      autoLoadQueue.markMounted(elementId);
    },

    /** 元素卸载通知：计数归零才删除；不调度队列（卸载只会减少待加载项） */
    markElementUnmounted(elementId: string) {
      autoLoadQueue.markUnmounted(elementId);
    },

    /**
     * 登记页面引用解析任务（只由 pageStore.setPageData 调用）。
     * 自动加载队列在发请求前等待它，保证引用变量的值与引用数据源的 wire 字段已是最新。
     */
    setAutoLoadGate(task?: Promise<unknown> | null) {
      autoLoadQueue.setGate(task);
    },

    /** 等待页面引用解析落定（失败 / 超时都降级继续，绝不阻断队列） */
    waitAutoLoadGate(): Promise<void> {
      return autoLoadQueue.waitGate();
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
      autoLoadQueue.forceReplay();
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
    setModuleInterceptors(moduleId: string, interceptors?: ModuleInterceptors[string]) {
      this.moduleInterceptors[moduleId] = interceptors;
    },

    /** 同步某模块的多环境配置（来自 `GET /modules/detail` 的 `envs`；传 undefined 表示清空） */
    setModuleEnvs(moduleId: string, envs?: ModuleEnvs[string]) {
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
     * 核心加载：sourceType 分发，包络解析，错误记录。
     * mockData 语义：**只由 `useMock` 开关决定**。为 true 时不发真实请求、直接以 mock 为数据
     *（缺 mock 内容则报错）；为 false / 未设置时完全不使用 mock —— 正常请求，失败也不回退。
     *
     * 拦截器：仅 sourceType==='api'。前置（before）只在真实请求路径上执行（见 dispatch，
     * 使用 mock 时没有请求可拦截）；后置（after）对「最终将写入 apiState.data 的结果」
     *（含 mock 结果）统一加工。
     */
    async load(
      apiId: string,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<void> {
      // 自检探针在本次加载开始时取一次：即使自检中途结束，也不影响这条请求的记录落点
      const probe = this.runtimeSelfCheck;
      const definition = this.definitions[apiId];
      if (!definition) {
        this.states[apiId] = { loading: false, data: undefined, rawData: undefined, error: `未找到数据源: ${apiId}` };
        if (probe) {
          probe.requests[apiId] = {
            apiId,
            startedAt: Date.now(),
            finishedAt: Date.now(),
            status: 'failed',
            message: `未找到数据源: ${apiId}`,
          };
        }
        return;
      }

      // 接口级请求参数是唯一来源：发请求前求值并合并（见 data/requestArgs.ts）。调用点显式传入的
      // 参数仍然优先，以兼容存量页面（事件动作里还留着旧的 args，UI 已不再提供编辑入口）。
      const requestArgs = this.resolveRequestArgs(definition);
      const mergedParams = requestArgs ? { ...(requestArgs.args || {}), ...(params || {}) } : params;
      const mergedArgModes = requestArgs ? { ...(requestArgs.argModes || {}), ...(argModes || {}) } : argModes;

      // 必须是 reactive 代理：后续 apiState.data/error/loading 赋值走 set trap 触发响应式，
      // 否则存进 states 的是原始对象，直接改 raw 不触发 → 数据就绪组件不自动渲染。
      const apiState: ApiState = reactive({ loading: true, data: undefined, rawData: undefined, error: undefined });
      this.states[apiId] = apiState;
      if (probe) {
        probe.requests[apiId] = { apiId, startedAt: Date.now(), status: 'pending' };
      }
      // 拦截链现算：配置在加载期间可能刚被写入（页面级拦截器踩过这个坑，见 reloadLoaded）
      const afterRules = this.effectiveInterceptors(definition).after;
      try {
        let finalData: any;
        let finalRaw: any;
        if (definition.sourceType === 'api' && definition.useMock === true) {
          // 开启「使用 Mock 数据」：不请求，直接以 mock 为数据（mock 已是解包后的数据体）。
          // 没配 mock 内容视为配置错误——不能再悄悄回落去发真实请求。
          if (definition.mockData === undefined) {
            throw new Error(`数据源 ${definition.name || apiId} 已开启 Mock 数据，但未配置 Mock 内容`);
          }
          finalData = definition.mockData;
          finalRaw = definition.mockData;
        } else {
          const result = await this.dispatch(definition, mergedParams, mergedArgModes);
          finalData = result.data;
          finalRaw = result.raw;
        }
        // 后置拦截器：对将写入 apiState.data 的结果统一加工（rawData 保持原始）
        if (definition.sourceType === 'api') {
          finalData = applyAfter(afterRules, finalData, finalRaw, this.buildRuleContext());
        }
        apiState.data = finalData;
        apiState.rawData = finalRaw;
        // 返回数据写入页面变量：与组件消费到的数据同源（见 data/variableWrites.ts）。
        // 独立 try/catch：变量写入失败不能污染 apiState.error。
        applyVariableWrites({ apiId, definition, data: finalData, probe });
        if (probe && probe.requests[apiId]) {
          probe.requests[apiId].status = 'ok';
          probe.requests[apiId].finishedAt = Date.now();
        }
        // TODO: tips.success 系统提示（避免 store 依赖 UI，后续在面板/动作层接入 ElMessage）
      } catch (error) {
        apiState.error = error;
        if (probe && probe.requests[apiId]) {
          probe.requests[apiId].status = 'failed';
          probe.requests[apiId].finishedAt = Date.now();
          probe.requests[apiId].message = error instanceof Error ? error.message : String(error);
          probe.requests[apiId].errorName = error instanceof Error ? error.name : typeof error;
          probe.requests[apiId].isAxiosError = Boolean((error as any)?.isAxiosError || (error as any)?.response);
        }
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
        case 'api':
          return executeApiRequest(this.requestPipelineInput(definition, params, argModes));
        default:
          throw new Error(`未知数据源类型: ${(definition as any).sourceType}`);
      }
    },

    /**
     * 把当前 store 状态收成请求管线的入参（组包 / 选链 / 规则上下文都从同一份状态来）。
     * 管线本身是纯函数（requestPipeline.ts），Pinia 依赖只留在这一侧。
     */
    requestPipelineInput(
      definition: ApiDefinition,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ) {
      return {
        definition,
        params,
        argModes,
        requestConfig: this.requestConfig,
        moduleEnvs: this.moduleEnvs,
        moduleInterceptors: this.moduleInterceptors,
        pageModuleId: this.pageModuleId,
        ruleContext: this.buildRuleContext(),
        // 自检期间由引擎发起的请求不弹全局错误提示：失败原文已经进报告
        silentError: Boolean(this.runtimeSelfCheck),
      };
    },

    /**
     * 某定义的生效拦截链（Koa 洋葱：L1模块 → L2页面 → L3接口；after 反向折返）。
     * 组装规则是纯函数（requestPipeline.ts 的 selectInterceptors），这里只负责喂当前 store 状态。
     */
    effectiveInterceptors(definition: ApiDefinition) {
      return selectInterceptors({
        definition,
        requestConfig: this.requestConfig,
        moduleInterceptors: this.moduleInterceptors,
        pageModuleId: this.pageModuleId,
      });
    },

    /** 接口级请求参数求值（实现在 data/requestArgs.ts，这里只喂当前 states） */
    resolveRequestArgs(definition: ApiDefinition) {
      return evaluateRequestArgs(definition, this.states);
    },

    /** 拦截器表达式基准 context：{ apis, vars, storage, env }（实现在 data/expressionContext.ts） */
    buildRuleContext(): Record<string, any> {
      return createRuleContext(this.states, this.requestConfig.env);
    },

    // ==================== 运行时自检 ====================

    /**
     * 开始一次运行时自检：建探针，并清掉这些 autoLoad 数据源的状态，
     * 让随后的画布重挂载按「首次进入页面」的语义真正重放请求。
     * 只清 autoLoad 的键：手工 / 事件触发的数据源保持原样（自检不重放它们）。
     */
    beginRuntimeSelfCheck(apiIds: string[]): void {
      const uniqueApiIds = Array.from(new Set((apiIds || []).filter(Boolean)));
      uniqueApiIds.forEach((apiId) => {
        delete this.states[apiId];
      });
      this.runtimeSelfCheck = {
        startedAt: Date.now(),
        apiIds: uniqueApiIds,
        requests: {},
        variableWrites: [],
        events: [],
      };
    },

    /** 结束自检：取走探针并清空（报告由调用方基于它构建） */
    endRuntimeSelfCheck(): RuntimeSelfCheckProbe | null {
      const probe = this.runtimeSelfCheck;
      this.runtimeSelfCheck = null;
      return probe;
    },

    /** 记录一次事件演练（自检编排层在动作跑完后调用） */
    recordRuntimeSelfCheckEvent(event: RuntimeSelfCheckProbeEvent): void {
      this.runtimeSelfCheck?.events.push(event);
    },

    /**
     * 接口状态快照。浅拷贝足够：`load` 每次都新建 reactive 状态对象再整体替换，
     * 旧对象之后不会被继续修改。
     */
    snapshotStates(): Record<string, ApiState> {
      return { ...this.states };
    },

    /** 按快照还原接口状态（自检结束后恢复自检前的数据） */
    restoreStates(snapshot: Record<string, ApiState>): void {
      this.states = { ...snapshot };
    },

    /** 清理（切页时重置） */
    clear() {
      this.states = {};
      this.definitions = {};
      this.moduleInterceptors = {};
      this.moduleEnvs = {};
      this.pageModuleId = undefined;
      this.runtimeSelfCheck = null;
      autoLoadQueue.reset();
    },
  },
});
