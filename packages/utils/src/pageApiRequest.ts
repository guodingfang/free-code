import type { RequestClientOptions } from '@free-code/request';
import type { ApiResultMapping } from './apiForm';
import { RequestClient } from '@free-code/request';
import { isCancel } from 'axios';
import { ElMessage } from 'element-plus';
import { get } from 'lodash-es';

/**
 * 页面接口（数据引擎）的专用出网点：`packages/store/src/modules/data/requestPipeline.ts`
 * 的 `executeApiRequest`。平台/配套请求（模块详情、字典、变量、数据源、组件配置）走
 * `platformRequest.ts` 的 `createPlatformRequestClient`，不经过这里。
 *
 * 这里**不碰平台登录态**：
 * - 不注入 `authorization`：页面接口的凭证由页面/模块/接口三级拦截器（`setHeader`）或接口头
 *   显式配置，外部系统的 token 不能被平台令牌覆盖；
 * - 不挂 `installAuthRefresh`：业务码 1002 在这里只说明「这个接口失败了」，不代表平台登录过期
 *   —— 外部系统也用 1002 时，换平台令牌既救不了它，刷新失败还可能把用户踢下线。
 *
 * 成功码校验与失败提示也收敛在这里（见下方响应拦截器），数据引擎不再各写一遍。
 */
function createPageApiClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    baseURL,
    timeout: 60_000,
    // @free-code/request 会给实例挂默认 Content-Type: application/json;charset=utf-8。
    // 这个实例同时服务页面数据引擎（可能跨域直连网关）：GET 带上非简单头会触发浏览器
    // CORS 预检，表现就是每次调用多出一条 OPTIONS 204 + 实际请求 200。
    // 置空实例级默认头，让 GET 回到简单请求；POST/PUT 的 JSON Content-Type 由 axios
    // 按请求体自动补上，需要显式头的调用方仍可通过 options / 单次 config 传入。
    headers: {},
    ...options,
  });

  /**
   * 配置的成功码校验：请求 config 上带 `apiResult`（即该接口的 `result` 映射）才生效。
   *
   * 校验口径（与编辑器里保存的字段一一对应）：
   * - 没有 `apiResult`：不是配置进来的页面接口，原样放行（本客户端只会收到配置接口）；
   * - 状态码字段取不到值：按失败处理 —— 缺字段说明接口形状或字段映射配错了，
   *   静默成功只会让组件拿着脏数据渲染；
   * - `code !== codeValue`：失败，优先用 `msg` 字段的后端原文，取不到再给默认文案。
   *
   * 失败一律「弹一条提示 + 抛错」：提示面向用户，抛错让数据引擎把 `apiState.error` 落下来
   *（组件错误态、运行时自检都靠它）。相同文案用 `grouping` 合并，避免一个页面多个接口
   *  同时失败时刷屏。自检发起的请求带 `silentError`：只抛错、不弹提示（失败原文已经进报告，
   *  再弹一屏红条只会盖住报告）。
   */
  client.addResponseInterceptor({
    fulfilled: (response) => {
      const config = response.config as PageApiRequestConfig | undefined;
      const mapping = config?.apiResult;
      if (!mapping) return response;

      const body = response.data;
      const actualCode = get(body, mapping.code);
      if (actualCode === undefined) {
        throw reportFailure(`接口返回缺少状态码字段「${mapping.code}」`, config);
      }
      if (actualCode !== mapping.codeValue) {
        const backendMessage = mapping.msg ? get(body, mapping.msg) : undefined;
        // 后端文案可能是「登录已失效」这类面向用户的原文，也可能在「成功码配错了」时返回「成功」
        // —— 统一加前缀，避免一条红色提示写着「成功」让人以为是误报
        throw reportFailure(
          typeof backendMessage === 'string' && backendMessage.trim()
            ? `接口返回失败：${backendMessage.trim()}`
            : `接口返回失败（${mapping.code}=${String(actualCode)}，期望 ${String(mapping.codeValue)}）`,
          config,
        );
      }
      return response;
    },
    rejected: (error) => {
      // 取消（组件卸载 / 主动中止）不是失败，不打扰用户
      if (!isCancel(error)) {
        const status = error?.response?.status;
        notifyError(
          status ? `接口请求失败（HTTP ${status}）` : '接口请求失败：网络异常或接口地址不可达',
          error?.config as PageApiRequestConfig | undefined,
        );
      }
      throw error;
    },
  });

  return client;
}

/**
 * 请求 config 上由数据引擎带下来的两个字段（其余都是 axios 自己的配置）。
 */
interface PageApiRequestConfig {
  /** 该接口配置的 `result` 映射，见上方校验说明 */
  apiResult?: ApiResultMapping;
  /**
   * 自检发起：失败只抛错、不弹全局提示。
   *
   * 运行时自检会把每个失败接口的原文收进报告（自检探针 / `apiState.error`），全局再弹
   * 一条红条既重复又会刷屏。放在请求上而不是做成模块级开关：自检超时后遗留的那条请求
   * 结束得比自检晚，按请求标记才不会在自检结束后又冒出一条无主提示。
   */
  silentError?: boolean;
}

/** 弹一条错误提示（相同文案合并计数） */
function notifyError(text: string, config?: PageApiRequestConfig): void {
  if (config?.silentError) return;
  ElMessage.error({ grouping: true, message: text });
}

/** 失败提示 + 抛给数据引擎的错误：提示给人看，Error 给 apiState.error / 自检报告看 */
function reportFailure(text: string, config?: PageApiRequestConfig): Error {
  notifyError(text, config);
  return new Error(text);
}

const baseURL = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';

/**
 * 页面接口专用的裸 axios 实例。导出的是 `RequestClient.instance`（不是包装器）：
 * 数据引擎按接口配置自行拼请求（含自定义 `apiResult`），本来就不走 preset 那套解包。
 */
export const pageApiClient = createPageApiClient(baseURL).instance;

export default pageApiClient;
