import type { RequestClientOptions } from '@free-code/request';
import type { ApiResultMapping } from './apiForm';
import { RequestClient } from '@free-code/request';
import { isCancel } from 'axios';
import { ElMessage } from 'element-plus';
import { get } from 'lodash-es';

/**
 * 页面接口（数据引擎）的专用出网点，调用方见 `packages/store/src/modules/data/requestPipeline.ts`。
 * 这里**不碰平台登录态**：不注入 authorization（页面凭证由三级拦截器/接口头决定），
 * 不挂 `installAuthRefresh`（外部系统的 1002 不代表平台登录过期）。
 * 成功码校验与失败提示也收敛在这里。
 */
function createPageApiClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    baseURL,
    timeout: 60_000,
    // 置空实例级默认 Content-Type：GET 带非简单头会触发 CORS 预检（多一条 OPTIONS）。
    // POST/PUT 的 JSON 头由 axios 按请求体自动补，需要显式头的调用方仍可通过 config 传入。
    headers: {},
    ...options,
  });

  /**
   * 配置的成功码校验：config 带 `apiResult`（该接口的 `result` 映射）才生效。
   * - 无 `apiResult`：原样放行；
   * - 状态码字段取不到：按失败处理，缺字段说明映射配错，静默成功只会让组件拿脏数据渲染；
   * - `code !== codeValue`：失败，优先用 `msg` 字段的后端原文。
   * 失败一律「弹提示 + 抛错」：提示给人看，抛错让数据引擎落下 `apiState.error`；
   * 自检请求带 `silentError`，只抛错不弹提示。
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
        // 后端文案可能恰好是「成功」（成功码配错时），统一加前缀避免红条误报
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

/** 数据引擎带下来的额外字段（其余是 axios 配置）。 */
interface PageApiRequestConfig {
  /** 该接口配置的 `result` 映射，见上方校验说明 */
  apiResult?: ApiResultMapping;
  /**
   * 自检发起：失败只抛错、不弹全局提示。按请求标记（而非模块级开关），避免自检结束后遗留请求冒出无主提示。
   */
  silentError?: boolean;
}

function notifyError(text: string, config?: PageApiRequestConfig): void {
  if (config?.silentError) return;
  ElMessage.error({ grouping: true, message: text });
}

/** 失败提示 + 抛给数据引擎的错误：提示给人看，Error 给 apiState.error / 自检报告看 */
function reportFailure(text: string, config?: PageApiRequestConfig): Error {
  notifyError(text, config);
  return new Error(text);
}

const defaultBaseURL = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';

/**
 * 页面接口专用的裸 axios 实例（导出 `RequestClient.instance`）：数据引擎按接口配置自行拼请求，不走 preset 解包。
 */
export const pageApiClient = createPageApiClient(defaultBaseURL).instance;

/**
 * 子应用运行时覆盖网关地址（父应用注入的 `apiBaseURL`）。
 * 传空值恢复构建期默认值；只影响未配置 apiPrefix / 绝对地址的页面接口。
 */
export function configurePageApiBaseURL(baseURL?: string | null): void {
  pageApiClient.defaults.baseURL = baseURL || defaultBaseURL;
}

export default pageApiClient;
