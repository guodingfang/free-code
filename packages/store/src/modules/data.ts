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
import { isNotFoundError } from './data/errorClassify';
import { buildExpressionContext, buildRuleContext as createRuleContext } from './data/expressionContext';
import { evaluateRequestArgs } from './data/requestArgs';
import { applyVariableWrites } from './data/variableWrites';
import {
  executeApiRequest,
  executeDownloadRequest,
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
  /** 模块级 L1 拦截器（key=moduleId）；由 pageStore 带入，选链见 requestPipeline.ts */
  moduleInterceptors: ModuleInterceptors;
  /** 模块多环境配置（key=moduleId，来自 `GET /modules/detail` 的 envs）；assembleRequest 按当前 env 组包 */
  moduleEnvs: ModuleEnvs;
  /** 页面归属模块：自建接口取它的 L1，reference 数据源优先用 source.moduleId */
  pageModuleId?: string;
  /** 运行时自检探针：非空时记录每次加载与变量写入；平时为 null，不影响正常加载路径 */
  runtimeSelfCheck: RuntimeSelfCheckProbe | null;
  /** 渲染端访客接口 Mock：apiId → 模拟数据体；只在本机生效，不进页面配置 */
  runtimeMocks: Record<string, any>;
}

/** autoLoad 队列封在 data/autoLoadQueue.ts；宿主每次调度现读最新 definitions / states */
const autoLoadQueue = createAutoLoadQueue(() => useDataStore());

/** 每个接口的加载序号：并发请求只认最后一次响应，旧结果不能覆盖新结果。 */
const loadSeqByApi = new Map<string, number>();

export const useDataStore = defineStore('data', {
  state: (): DataState => ({
    states: {},
    definitions: {},
    requestConfig: {},
    moduleInterceptors: {},
    moduleEnvs: {},
    runtimeSelfCheck: null,
    runtimeMocks: {},
  }),
  actions: {
    /** 整体替换访客接口 Mock 覆盖；不传 = 清空 */
    setRuntimeMocks(mocks?: Record<string, any>) {
      this.runtimeMocks = mocks ? { ...mocks } : {};
    },

    /** syncApis 不直接发请求：登记定义后由 autoLoadQueue 串行触发，保证首屏上下文同一份。 */
    syncApis(apis: Record<string, ApiDefinition> | undefined) {
      this.definitions = apis || {};
      // definitions 在换页 / 删接口时整体替换：不同步剪掉旧状态，上一页的数据会一直留在
      // states 里（表达式还能读到，ensureLoaded 也会把同 id 的新接口误判成「已加载」）
      Object.keys(this.states).forEach((apiId) => {
        if (!this.definitions[apiId]) delete this.states[apiId];
      });
      this.scheduleAutoLoad();
    },

    /** 安排自动加载（nextTick 后按页面接口顺序串行消费队列） */
    scheduleAutoLoad() {
      autoLoadQueue.schedule();
    },

    /** 元素挂载通知：记引用计数并再跑队列；与页面级共用同一串行队列与 gate 语义，不直接发请求 */
    markElementMounted(elementId: string) {
      autoLoadQueue.markMounted(elementId);
    },

    /** 元素卸载通知：计数归零才删除；不调度队列（卸载只会减少待加载项） */
    markElementUnmounted(elementId: string) {
      autoLoadQueue.markUnmounted(elementId);
    },

    /** 登记页面引用解析任务：队列发请求前等待它，保证引用变量与 wire 字段最新 */
    setAutoLoadGate(task?: Promise<unknown> | null) {
      autoLoadQueue.setGate(task);
    },

    /** 等待页面引用解析落定（失败 / 超时都降级继续，绝不阻断队列） */
    waitAutoLoadGate(): Promise<void> {
      return autoLoadQueue.waitGate();
    },

    /** 强制重放单个数据源：接口级参数由 load 合并，这里只等 gate；事件动作不要走这里 */
    async reloadWithRequestArgs(apiId: string): Promise<void> {
      await this.waitAutoLoadGate();
      if (!this.definitions[apiId]) return;
      return this.load(apiId);
    },

    /** 强制重放全部 autoLoad 数据源（编辑器应用页面 JSON 用）：跳过 states 幂等，仍走 gate + 串行队列 */
    forceAutoLoad() {
      autoLoadQueue.forceReplay();
    },

    /** 同步请求配置（由 pageStore 调用） */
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

    /** 幂等加载：无参 autoLoad 交给队列保序，带参的事件调用立即加载。 */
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

    /** 重放已加载的数据源（配置变更后），只碰 states 里已有的键。 */
    reloadLoaded() {
      Object.keys(this.states).forEach((apiId) => {
        if (this.definitions[apiId]) void this.reloadWithRequestArgs(apiId);
      });
    },

    /** mockData 只由 useMock 决定：true 不发请求、缺 mock 报错，false 绝不回退 mock。 */
    async load(
      apiId: string,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
    ): Promise<void> {
      // 自检探针在加载开始时取一次：自检中途结束也不影响这条记录落点
      const probe = this.runtimeSelfCheck;
      const seq = (loadSeqByApi.get(apiId) || 0) + 1;
      loadSeqByApi.set(apiId, seq);
      const isLatest = () => loadSeqByApi.get(apiId) === seq;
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

      // 接口级请求参数发请求前求值合并；调用点显式传入的参数优先（兼容存量事件动作）
      const requestArgs = this.resolveRequestArgs(definition);
      const mergedParams = requestArgs ? { ...(requestArgs.args || {}), ...(params || {}) } : params;
      const mergedArgModes = requestArgs ? { ...(requestArgs.argModes || {}), ...(argModes || {}) } : argModes;
      const previousData = this.states[apiId]?.data;

      // 必须是 reactive 代理：存原始对象时直接改 data 不触发响应式，数据就绪组件不会重渲染。
      const apiState: ApiState = reactive({ loading: true, data: undefined, rawData: undefined, error: undefined });
      this.states[apiId] = apiState;
      if (probe) {
        probe.requests[apiId] = { apiId, startedAt: Date.now(), status: 'pending' };
      }
      // 拦截链现算：配置可能在加载期间刚被写入
      const afterRules = this.effectiveInterceptors(definition).after;
      try {
        let finalData: any;
        let finalRaw: any;
        const hasRuntimeMock = Object.prototype.hasOwnProperty.call(this.runtimeMocks, apiId);
        if (hasRuntimeMock) {
          const runtimeMock = this.runtimeMocks[apiId];
          finalData =
            typeof runtimeMock === 'function'
              ? runtimeMock({ definition, params: mergedParams, argModes: mergedArgModes, liveData: previousData })
              : runtimeMock;
          finalRaw = finalData;
        } else if (definition.sourceType === 'api' && definition.useMock === true) {
          // useMock：不请求，mock 即数据体；未配 mock 视为配置错误，不回落真实请求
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
        // 后置拦截器加工写入 apiState.data 的结果（rawData 保持原始）
        if (definition.sourceType === 'api') {
          finalData = applyAfter(afterRules, finalData, finalRaw, this.buildRuleContext());
        }
        apiState.data = finalData;
        apiState.rawData = finalRaw;
        // 出参写入页面变量；独立 try/catch：写变量失败不能污染 apiState.error。
        // 已经被新请求取代的旧响应不再写变量，否则会用过期数据盖掉新值。
        if (isLatest()) applyVariableWrites({ apiId, definition, data: finalData, probe });
        if (probe && isLatest() && probe.requests[apiId]) {
          probe.requests[apiId].status = 'ok';
          probe.requests[apiId].finishedAt = Date.now();
        }
        // TODO: 接入 ElMessage 成功提示（store 不依赖 UI，留待面板/动作层）
      } catch (error) {
        if (probe && isLatest() && probe.requests[apiId]) {
          probe.requests[apiId].status = 'failed';
          probe.requests[apiId].finishedAt = Date.now();
          probe.requests[apiId].message = error instanceof Error ? error.message : String(error);
          probe.requests[apiId].errorName = error instanceof Error ? error.name : typeof error;
          probe.requests[apiId].isAxiosError = Boolean((error as any)?.isAxiosError || (error as any)?.response);
        }
        // 404 是「页面配了但资源没发布」的常态：按空数据降级，别让组件挂在错误态
        if (isNotFoundError(error)) {
          apiState.data = undefined;
          apiState.rawData = undefined;
          apiState.error = undefined;
          if (probe && isLatest() && probe.requests[apiId]) {
            probe.requests[apiId].message = '资源不存在（HTTP 404），已按空数据降级';
          }
          console.warn(`[DataEngine] 数据源 ${definition.name || apiId} 返回 404，已按空数据降级`);
          return;
        }
        apiState.error = error;
        // TODO: tips.isError 时弹系统错误提示
        console.warn(`[DataEngine] 数据源 ${definition.name || apiId} 加载失败:`, error);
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
     * 导出：按接口定义发一次二进制请求，返回 `{ blob, filename }`。
     *
     * 与 `load` 的区别只有两点：不写 `states`（导出不该把表格数据顶掉），
     * 以及按 Blob 取回。参数合并规则与 `load` 完全一致，动作里只要给覆盖项。
     */
    async download(
      apiId: string,
      params?: Record<string, any>,
      argModes?: Record<string, 'query' | 'body'>,
      fallbackFilename?: string,
    ): Promise<{ blob: Blob; filename: string }> {
      const definition = this.definitions[apiId];
      if (!definition) throw new Error(`未找到数据源: ${apiId}`);
      if (definition.sourceType !== 'api') throw new Error(`数据源 ${definition.name || apiId} 不是接口，无法导出`);
      const requestArgs = this.resolveRequestArgs(definition);
      const mergedParams = requestArgs ? { ...(requestArgs.args || {}), ...(params || {}) } : params;
      const mergedArgModes = requestArgs ? { ...(requestArgs.argModes || {}), ...(argModes || {}) } : argModes;
      return executeDownloadRequest(
        this.requestPipelineInput(definition, mergedParams, mergedArgModes),
        fallbackFilename,
      );
    },

    /** 收当前 store 状态为管线入参；管线本身是纯函数（requestPipeline.ts） */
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
        // 自检期间不弹全局错误提示：失败原文已进报告
        silentError: Boolean(this.runtimeSelfCheck),
      };
    },

    /** Koa 洋葱链：L1 模块 → L2 页面 → L3 接口（after 反向）；组装用纯函数 selectInterceptors */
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

    /** 开始自检：清掉待重放数据源的状态，让画布按「首次进入页面」重放；只清这些键。 */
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

    /** 接口状态快照：浅拷贝足够，load 每次新建 reactive 状态对象整体替换 */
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
      loadSeqByApi.clear();
      autoLoadQueue.reset();
    },
  },
});
