import type { RequestClient } from './request-client';
import type { MakeErrorMessageFn, ResponseInterceptorConfig } from './types';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { isFunction } from 'lodash-es';
import axios, { AxiosHeaders } from 'axios';

export const defaultResponseInterceptor = ({
  codeField = 'code',
  dataField = 'data',
  successCode = 0,
}: {
  /** 响应数据中代表访问结果的字段名 */
  codeField: string;
  /** 响应数据中装载实际数据的字段名，或者提供一个函数从响应数据中解析需要返回的数据 */
  dataField: ((response: any) => any) | string;
  /** 当codeField所指定的字段值与successCode相同时，代表接口访问成功。如果提供一个函数，则返回true代表接口访问成功 */
  successCode: ((code: any) => boolean) | number | string;
}): ResponseInterceptorConfig => {
  return {
    fulfilled: (response) => {
      const { config, data: responseData, status } = response;
      console.log('🚀 ~ defaultResponseInterceptor ~ responseData:', responseData);

      if (config.responseReturn === 'raw') {
        return response;
      }

      if (status >= 200 && status < 400) {
        if (config.responseReturn === 'body') {
          return responseData;
        } else if (
          isFunction(successCode) ? successCode(responseData[codeField]) : responseData[codeField] === successCode
        ) {
          return isFunction(dataField) ? dataField(responseData) : responseData[dataField];
        }
      }
      throw Object.assign({}, response, { response });
    },
  };
};

/** 重放标记：打在 config 上，防「失效 → 刷新 → 重放 → 又失效」的死循环（invest-pro 的 `__isRetryRequest`） */
const REPLAY_FLAG = '__authReplayed';

interface ReplayableConfig extends InternalAxiosRequestConfig {
  [REPLAY_FLAG]?: boolean;
}

export interface AuthenticateInterceptorOptions {
  /**
   * 挂拦截器的客户端。换牌状态（`isRefreshing` / `refreshTokenQueue`）挂在客户端上，
   * 重放也走它的 axios 实例 —— 用别的实例重放会绕过同一条拦截链（解包、错误提示都不生效）。
   */
  client: RequestClient;
  /**
   * 用 refresh token 换新 access token；拿不到就返回空值或抛错（两者等价，这里都收敛成「没换到」）。
   *
   * 失败语义（清凭据、广播、`onExpired` 通知）属于实现方，这里不重复触发 —— 断网、5xx
   * 这类「不是凭据的错」不该被同一条路径踢下线。本仓的接法见 `@free-code/utils` 的
   * `authRefresh.ts`（`refreshOnce` 单飞 + `doRefresh` 的失败判定）。
   */
  doRefreshToken: () => Promise<string | null | undefined>;
  /**
   * 「刷新也救不回来」的兜底（跳登录 / 清 store）。在三种情况下调用：
   * 重放后仍然失效、`enableRefreshToken` 为 false、登录接口自己返回失效。
   */
  doReAuthenticate?: () => Promise<void> | void;
  /** 是否启用刷新；false 时任何失效都直接走 `doReAuthenticate`，与 invest-pro 同义 */
  enableRefreshToken?: boolean;
  /** 重放时怎么写 Authorization；默认 `Bearer ${token}` */
  formatToken?: (token: string) => string;
  /**
   * 原始信封里代表「登录失效」的业务码，默认 1002（后端业务失败走 HTTP 200，见
   * `errorMessageResponseInterceptor` 的注释）。传 `false` 只认 HTTP 401。
   */
  expiredCode?: number | false;
  /** 这些 URL 自己处理失效语义（如 `/auth/login`），既不触发刷新也不兜底重认证 */
  isRefreshExcluded?: (url?: string) => boolean;
}

/**
 * 登录失效 → 换令牌 → 重放原请求。两个分支都要接：
 *
 * - `fulfilled`：HTTP 200 + 业务码 1002（当前网关的失效语义）；
 * - `rejected`：HTTP 401（真实网关对过期 token 也可能直接用状态码）——契约没定死，两条都实现。
 *
 * 并发命中时按 invest-pro 的做法排队：`client.isRefreshing` 只让第一个请求去换牌，
 * 其余挂到 `client.refreshTokenQueue`，拿到新令牌后各自重放；换不到则各自走自己的失败分支。
 *
 * ⚠️ 必须挂在 `defaultResponseInterceptor` **之前**：解包之后业务码就没了，排在后面会静默失效。
 * 挂在后面还有一个后果：401 会先被 `errorMessageResponseInterceptor` 弹「登录已失效」，
 * 于是每次静默换牌都伴随一条报错提示。
 */
export const authenticateResponseInterceptor = ({
  client,
  doRefreshToken,
  doReAuthenticate,
  enableRefreshToken = true,
  formatToken = (token: string) => `Bearer ${token}`,
  expiredCode = 1002,
  isRefreshExcluded = () => false,
}: AuthenticateInterceptorOptions): ResponseInterceptorConfig => {
  /** 原始信封是否表示登录失效。number / string 都认，避免后端换个序列化方式就静默失效 */
  const isExpired = (body: unknown): boolean => {
    if (expiredCode === false) return false;
    const code = (body as { code?: unknown } | null | undefined)?.code;
    return typeof code === 'number' ? code === expiredCode : code === String(expiredCode);
  };

  const isReplayed = (config?: ReplayableConfig): boolean => !!config?.[REPLAY_FLAG];

  /**
   * 打标后原样重放：只替换 Authorization，method / params / data / responseReturn 全部沿用，
   * 重放结果仍然要再过一遍后面的拦截器（解包与错误提示）。
   */
  const replay = (config: ReplayableConfig, token: string): Promise<AxiosResponse> => {
    const headers = AxiosHeaders.from(config.headers);
    headers.set('authorization', formatToken(token));
    return client.instance.request({ ...config, headers, [REPLAY_FLAG]: true } as ReplayableConfig);
  };

  /**
   * 换一次牌；并发请求共用这一轮结果（`isRefreshing` + `refreshTokenQueue`）。
   * 返回 null = 这一轮没换到：不在这里调 `doReAuthenticate`，因为失败是「断网」还是「凭据作废」
   * 只有 `doRefreshToken` 的实现知道，兜底也归它。
   */
  const acquireToken = (): Promise<string | null> => {
    if (client.isRefreshing) {
      return new Promise((resolve) => {
        client.refreshTokenQueue.push(resolve);
      });
    }

    client.isRefreshing = true;
    return (async () => {
      try {
        const token = (await doRefreshToken()) || null;
        // 同步放行等待者：拿到令牌各自重放，换不到各自失败（不能塞空令牌去重放）
        client.refreshTokenQueue.splice(0).forEach((resolve) => resolve(token));
        return token;
      } catch {
        client.refreshTokenQueue.splice(0).forEach((resolve) => resolve(null));
        return null;
      } finally {
        client.isRefreshing = false;
      }
    })();
  };

  return {
    fulfilled: async (response) => {
      const config = response.config as ReplayableConfig;
      if (!isExpired(response.data)) return response;

      // 换过牌还是失效 → 新令牌也不被接受，兜底；关掉刷新时同理
      if (isReplayed(config) || !enableRefreshToken) {
        await doReAuthenticate?.();
        return response;
      }
      // 登录 / 登出 / 兑换接口自己的 1002 有各自语义（如「兑换失败照常启动」），不碰
      if (isRefreshExcluded(config.url)) return response;

      const token = await acquireToken();
      // 没换到：交回原始响应，各端照旧走自己的未登录分支（如守卫跳登录）
      if (!token) return response;
      try {
        return await replay(config, token);
      } catch {
        // 重放自己失败（断网等）：同样交回原始响应，别让调用方拿到重放产生的错误
        return response;
      }
    },

    rejected: async (error: any) => {
      const config = error?.config as ReplayableConfig | undefined;
      // 只接管 401。断网 / 超时 / 5xx / 业务失败都原样抛给 errorMessageResponseInterceptor
      if (!config || error?.response?.status !== 401) throw error;

      if (isReplayed(config) || !enableRefreshToken) {
        await doReAuthenticate?.();
        throw error;
      }
      if (isRefreshExcluded(config.url)) throw error;

      const token = await acquireToken();
      if (!token) throw error;
      try {
        return await replay(config, token);
      } catch {
        // 重放仍 401 / 失败：抛**原始**错误，调用方看到的分支与不刷新时保持一致
        throw error;
      }
    },
  };
};

export const errorMessageResponseInterceptor = (makeErrorMessage?: MakeErrorMessageFn): ResponseInterceptorConfig => {
  return {
    rejected: (error: any) => {
      if (axios.isCancel(error)) {
        return Promise.reject(error);
      }

      const err: string = error?.toString?.() ?? '';
      let errMsg = '';
      if (err?.includes('Network Error')) {
        errMsg = '网络错误，请稍后再重试。';
      } else if (error?.message?.includes?.('timeout')) {
        errMsg = '请求超时，请稍后再重试。';
      }
      if (errMsg) {
        makeErrorMessage?.(errMsg, error);

        return Promise.reject(error);
      }

      let errorMessage: string;
      // 兼容当前系统的错误响应 -> 后端返回的错误信息
      // 注意这里只覆盖**传输层**失败：后端业务失败走的是 HTTP 200 + 非零 code，status 恒为 200，
      // 这一类不靠状态码判断（见文件头说明）。
      const status = error?.response?.status;
      switch (status) {
        case 400:
          errorMessage = '请求参数错误，请检查参数';
          break;
        case 401:
          errorMessage = '登录认证过期，请重新登录后继续。';
          break;
        case 403:
          errorMessage = '没有操作权限，请联系管理员。';
          break;
        case 404:
          errorMessage = '请求的资源不存在，请刷新后重试。';
          break;
        case 405:
          errorMessage = '请求方式不被允许。';
          break;
        case 408:
          errorMessage = '请求超时，请稍后再重试。';
          break;
        case 409:
          errorMessage = '数据已被他人修改，请刷新后重试。';
          break;
        case 413:
          errorMessage = '提交的内容过大，请减少后重试。';
          break;
        case 429:
          errorMessage = '操作过于频繁，请稍后再重试。';
          break;
        case 500:
          errorMessage = '服务器内部错误，请稍后再试。';
          break;
        case 501:
          errorMessage = '请求的服务尚未实现。';
          break;
        case 502:
          errorMessage = '网关异常，服务暂时不可用。';
          break;
        case 503:
          errorMessage = '服务暂时不可用，请稍后再试。';
          break;
        case 504:
          errorMessage = '网关超时，请稍后再试。';
          break;
        default: {
          errorMessage = '内部服务器错误，请稍后再试。';
        }
      }
      makeErrorMessage?.(errorMessage, error);
      return Promise.reject(error);
    },
  };
};
