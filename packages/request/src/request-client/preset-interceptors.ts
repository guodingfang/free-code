import type { RequestClient } from './request-client';
import type { MakeErrorMessageFn, ResponseInterceptorConfig } from './types';

import { isFunction } from 'lodash-es';
import axios from 'axios';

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
        } else {
          // 兼容 -- --
          return isFunction(dataField) ? dataField(responseData) : responseData[dataField];
        }
      }
      throw Object.assign({}, response, { response });
    },
  };
};

export const authenticateResponseInterceptor = () => {};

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
