import type { RequestClientOptions } from '@free-code/request';
import { RequestClient, defaultResponseInterceptor, errorMessageResponseInterceptor } from '@free-code/request';
import { ElMessage } from 'element-plus';
import { formatAccessToken, getAccessToken, installAuthRefresh, shouldSilenceAuthExpiredError } from './authRefresh';

/**
 * 平台请求客户端：各 app 的 `src/api/*` 与 store 的平台接口共用这一份拦截器栈（带平台登录态）：
 * 兜底注入 authorization、1002 换牌重放、按 `code === 0` 解包、失败弹提示；`pageApiClient` 不碰登录态。
 * `anonymous: true` 时跳过前两项，只保留解包与提示（公开接口用）。
 *
 * ⚠️ 拦截器顺序是承重的：`installAuthRefresh` 读**原始信封**的 `code === 1002`，必须排在解包拦截器**之前**，
 * 否则 response 已是 data 节点、`.code` 恒为 undefined，换牌静默失效。
 */

export interface PlatformRequestClientOptions extends RequestClientOptions {
  /**
   * 错误提示出口，缺省 `ElMessage.error`；admin 传本端 `message()` 套皮肤。
   * 传输层中文文案由 `errorMessageResponseInterceptor` 按状态码给出，取值顺序照 admin，别另造文案。
   */
  notifyError?: (message: string, error?: unknown) => void;
  /**
   * 匿名客户端：不注入 authorization、不装 1002 换牌。
   * 用于 `GET /pages/published` 这类 `security: []` 的公开接口 —— 带过期令牌只会触发一次
   * 无意义的换牌，子应用里换牌还归父应用管。
   */
  anonymous?: boolean;
  /**
   * 只注入令牌、不装 1002 换牌：接口自己把无 / 无效令牌按匿名处理（返回 1003 而不是 1002），
   * 永远不会命中换牌逻辑，装上也只会多一条无意义的重放路径。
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
 * 子应用运行时覆盖网关地址（父应用注入的 `apiBaseURL`）。
 * 传空值恢复构建期默认值；显式传入 `baseURL` 的客户端不受影响。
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
    // 平台令牌兜底注入：调用方显式指定的 authorization 优先（外部系统凭证不能被覆盖）。
    // 用 AxiosHeaders.has() 而不是读 config.headers.authorization —— has 是大小写不敏感的
    //（首字母大写的 `Authorization` 也认得出），读属性会漏判。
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

  return client;
}
