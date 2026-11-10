import type { AxiosInstance, AxiosResponse } from 'axios';

import type { RequestClientConfig, RequestClientOptions } from './types';

import axios from 'axios';

import { InterceptorManager } from './modules/interceptor';
import { FileUploader } from './modules/uploader';

type ParamsFormat = 'brackets' | 'comma' | 'indices' | 'repeat';

/**
 * 四种数组查询串格式（语义同 qs，不为此引依赖）：brackets `ids[]=1` / comma `ids=1,2` /
 * indices `ids[0]=1` / repeat `ids=1&ids=2`。只处理数组，嵌套对象由调用方自行 JSON.stringify。
 */
function serializeParams(params: Record<string, unknown>, format: ParamsFormat): string {
  const search = new URLSearchParams();
  const append = (key: string, value: unknown) => {
    if (value !== null && value !== undefined) search.append(key, String(value));
  };

  for (const [key, value] of Object.entries(params ?? {})) {
    if (!Array.isArray(value)) {
      append(key, value);
      continue;
    }
    if (format === 'comma') {
      if (value.length > 0) append(key, value.join(','));
      continue;
    }
    value.forEach((item, index) => {
      const itemKey = format === 'indices' ? `${key}[${index}]` : format === 'brackets' ? `${key}[]` : key;
      append(itemKey, item);
    });
  }
  return search.toString();
}

/** 字符串预设转成函数；调用方自己给的函数原样透传 */
function getParamsSerializer(paramsSerializer: RequestClientOptions['paramsSerializer']) {
  if (typeof paramsSerializer !== 'string') return paramsSerializer;
  return (params: Record<string, unknown>) => serializeParams(params, paramsSerializer);
}

class RequestClient {
  public addRequestInterceptor: InterceptorManager['addRequestInterceptor'];

  public addResponseInterceptor: InterceptorManager['addResponseInterceptor'];

  /** multipart 上传：FormData 的 Content-Type / boundary 由模块统一处理，业务侧不要自己拼 */
  public upload: FileUploader['upload'];

  /**
   * 公开而非私有：库级别的拦截器（如 `@free-code/utils` 的 `installAuthRefresh`）要挂在**同一个**
   * axios 实例上，拿不到实例就只能另建一个，于是令牌刷新、重放之类的能力会跟着分叉。
   */
  public readonly instance: AxiosInstance;

  /**
   * 是否正在刷新令牌 —— `authenticateResponseInterceptor` 用它决定「自己换牌」还是「排队等这一轮」。
   * 放在客户端上而不是拦截器闭包里：一个客户端可能装多个拦截器/多个入口，状态得只有一份。
   */
  public isRefreshing = false;

  /**
   * 等这一轮换牌结果的请求：resolve 新令牌；`null` 表示这一轮没换到，等待者各自走自己的失败分支。
   * 不用 `''` 表示失败（invest-pro 的做法）：空令牌重放只会再吃一个 401，还多绕一圈。
   */
  public refreshTokenQueue: Array<(token: string | null) => void> = [];

  constructor(options: RequestClientOptions = {}) {
    const defaultConfig: RequestClientOptions = {
      headers: {
        'Content-Type': 'application/json;charset=utf-8',
      },
    };
    const { ...axiosConfig } = options;
    const requestConfig = { ...defaultConfig, ...axiosConfig };
    requestConfig.paramsSerializer = getParamsSerializer(requestConfig.paramsSerializer);
    this.instance = axios.create(requestConfig);

    const interceptorManager = new InterceptorManager(this.instance);
    this.addRequestInterceptor = interceptorManager.addRequestInterceptor.bind(interceptorManager);
    this.addResponseInterceptor = interceptorManager.addResponseInterceptor.bind(interceptorManager);

    const fileUploader = new FileUploader(this);
    this.upload = fileUploader.upload.bind(fileUploader);
  }

  public delete<T = any>(url: string, config?: RequestClientConfig): Promise<T> {
    return this.request<T>(url, { ...config, method: 'DELETE' });
  }

  public get<T = any>(url: string, config?: RequestClientConfig): Promise<T> {
    return this.request<T>(url, { ...config, method: 'GET' });
  }

  /** 基础地址（相对路径请求与裸刷新实例都以它为准） */
  public getBaseUrl(): string | undefined {
    return this.instance.defaults.baseURL;
  }

  public post<T = any>(url: string, data?: any, config?: RequestClientConfig): Promise<T> {
    return this.request<T>(url, { ...config, data, method: 'POST' });
  }

  public put<T = any>(url: string, data?: any, config?: RequestClientConfig): Promise<T> {
    return this.request<T>(url, { ...config, data, method: 'PUT' });
  }

  public async request<T>(url: string, config: RequestClientConfig): Promise<T> {
    try {
      const response: AxiosResponse<T> = await this.instance({
        url,
        ...config,
        // 单次请求可以覆盖实例级预设；函数形式原样透传
        ...(config.paramsSerializer ? { paramsSerializer: getParamsSerializer(config.paramsSerializer) } : {}),
      });
      return response as T;
    } catch (error: any) {
      throw error.response ? error.response.data : error;
    }
  }
}

export { RequestClient };
