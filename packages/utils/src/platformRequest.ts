import type { RequestClientOptions } from '@free-code/request';
import {
  RequestClient,
  businessEnvelopeOf,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
} from '@free-code/request';
import { ElMessage } from 'element-plus';
import { ApiError } from './apiEnvelope';
import { formatAccessToken, getAccessToken, installAuthRefresh, shouldSilenceAuthExpiredError } from './authRefresh';

/**
 * 平台请求客户端：注入 token、1002 换牌、解包、失败提示；anonymous 跳过前两项。
 * 换牌拦截器必须排在解包之前，否则 `.code` 已是 undefined。
 */

export interface PlatformRequestClientOptions extends RequestClientOptions {
  /**
   * 错误提示出口，缺省 `ElMessage.error`；admin 传本端 `message()` 套皮肤。
   */
  notifyError?: (message: string, error?: unknown) => void;
  /**
   * 匿名客户端：不注入 token、不装换牌，用于 `/pages/published` 这类公开接口。
   */
  anonymous?: boolean;
  /**
   * 只注入令牌、不装换牌：接口把无 / 无效令牌按匿名处理（1003），换牌永远不会命中。
   */
  tokenOnly?: boolean;
}

function resolveBaseURL(): string {
  // store 等共享包按纯 tsc 编译，没有 vite/client 类型；与 pageApiRequest.ts 同款守卫
  return typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';
}

/** 已创建的平台客户端：运行时覆盖 baseURL 时要一起改（含 store / 各 app 的 api client） */
const platformClients = new Set<RequestClient>();
/** 子应用先于客户端创建时注入的地址；后创建的客户端直接用它 */
let runtimeBaseURL: string | null = null;

/**
 * 子应用运行时覆盖网关地址；传空值恢复构建期默认值，显式 baseURL 的客户端不受影响。
 */
export function configurePlatformBaseURL(baseURL?: string | null): void {
  runtimeBaseURL = baseURL || null;
  const nextBaseURL = runtimeBaseURL || resolveBaseURL();
  platformClients.forEach((client) => {
    client.instance.defaults.baseURL = nextBaseURL;
  });
}

export function createPlatformRequestClient(options: PlatformRequestClientOptions = {}): RequestClient {
  const { notifyError, anonymous = false, tokenOnly = false, ...clientOptions } = options;
  const hasExplicitBaseURL = Boolean(clientOptions.baseURL);
  const client = new RequestClient({ timeout: 60_000, baseURL: runtimeBaseURL || resolveBaseURL(), ...clientOptions });
  // 显式指定 baseURL 的客户端（外部系统）不参与运行时覆盖
  if (!hasExplicitBaseURL) platformClients.add(client);

  if (!anonymous) {
    // authorization 显式优先；用 AxiosHeaders.has() 判存在（大小写不敏感）。
    client.addRequestInterceptor({
      fulfilled: (config) => {
        const token = getAccessToken();
        if (token && !config.headers.has('authorization')) {
          config.headers.set('authorization', formatAccessToken(token));
        }
        return config;
      },
    });

    if (!tokenOnly) installAuthRefresh(client);
  }

  client.addResponseInterceptor(defaultResponseInterceptor({ codeField: 'code', dataField: 'data', successCode: 0 }));

  client.addResponseInterceptor(
    errorMessageResponseInterceptor((fallbackMessage: string, error) => {
      // 已确认登录失效且凭据已清：交给全局过期处理器（跳登录 / 弹确认）收尾，
      // 并发请求不再逐条弹「登录已过期」
      if (shouldSilenceAuthExpiredError(error)) return;
      const responseData = error?.response?.data ?? {};
      const text = responseData?.message ?? responseData?.error ?? fallbackMessage;
      if (notifyError) notifyError(text, error);
      else ElMessage.error(text);
    }),
  );

  /**
   * 把「带业务信封的失败」转成 `ApiError`，调用点才能按 `code` 分支。
   * 必须注册在 `errorMessageResponseInterceptor` 之后：提示已由它发过，这里只补业务码。
   * 少了这一步 `error instanceof ApiError` 恒为 false，「1100 → 从列表移除」等分支走不到。
   */
  client.addResponseInterceptor({
    rejected: (error: any) => {
      const envelope = businessEnvelopeOf(error);
      if (!envelope) return Promise.reject(error);
      /**
       * ⚠️ 第三个参数（原始信封）**不能传**：`ApiError.response` 一旦有值，
       * `RequestClient.request` 的 catch 会把它当 axios 响应解包成 `.response.data`，
       * 于是业务码与文案全丢，调用方只拿到 `null`。
       */
      return Promise.reject(new ApiError(envelope.code, envelope.message, undefined, envelope.data));
    },
  });

  return client;
}
