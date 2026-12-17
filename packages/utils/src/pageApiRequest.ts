import type { RequestClientOptions } from '@free-code/request';
import type { ApiResultMapping } from './apiForm';
import { RequestClient } from '@free-code/request';
import { isCancel } from 'axios';
import { ElMessage } from 'element-plus';
import { get } from 'lodash-es';

/**
 * 页面接口专用出网点，不碰平台登录态（不注入 token、不装换牌）；成功码校验收敛在这里。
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
   * 带 `apiResult` 才校验；取不到状态码字段按失败处理；失败一律提示 + 抛错，silentError 只抛不提示。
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

/**
 * 把二进制响应存成文件（导出）。
 *
 * `objectUrl` 必须 revoke：不释放的话每次导出都会把整份文件留在内存里，多导几次页面就卡。
 * 文件名优先用响应头（后端多数会带 `Content-Disposition` / `filename`）。
 */
export function saveBlobAsFile(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename || 'download';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // 立刻 revoke 会让部分浏览器来不及取数据，挪到下一轮事件循环
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/**
 * 从响应头读文件名：后端有的用 `Content-Disposition`，有的直接甩 `filename`
 * （目标项目的导出接口两种都有）。中文名一般是 `encodeURIComponent` 过的，需要解一次。
 */
export function readDownloadFilename(headers: Record<string, any> | undefined, fallback = 'download'): string {
  if (!headers) return fallback;
  const disposition = String(headers['content-disposition'] ?? headers['Content-Disposition'] ?? '');
  const fromDisposition = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1];
  const raw = fromDisposition || String(headers.filename ?? headers['file-name'] ?? '');
  if (!raw) return fallback;
  try {
    return decodeURI(String(raw));
  } catch {
    return String(raw);
  }
}

const defaultBaseURL = typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_BASE_URL || '/api' : '/api';

/**
 * 页面接口专用的裸 axios 实例（导出 `RequestClient.instance`）：数据引擎按接口配置自行拼请求，不走 preset 解包。
 */
export const pageApiClient = createPageApiClient(defaultBaseURL).instance;

/**
 * 覆盖页面接口网关地址；只影响未配置 apiPrefix / 绝对地址的接口。
 */
export function configurePageApiBaseURL(baseURL?: string | null): void {
  pageApiClient.defaults.baseURL = baseURL || defaultBaseURL;
}

/** 当前页面接口基址；子应用挂载时会由 configurePageApiBaseURL 改成平台地址 */
export function getPageApiBaseURL(): string {
  return String(pageApiClient.defaults.baseURL || defaultBaseURL);
}

export default pageApiClient;
