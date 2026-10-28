import { describe, expect, it } from 'vitest';
import {
  API_ERROR_MESSAGES,
  ApiError,
  NON_ENVELOPE_CODE,
  isApiResponse,
  messageOf,
  unwrap,
} from '../../packages/utils/src/apiEnvelope';

describe('isApiResponse', () => {
  it('accepts an envelope with numeric code and a data key', () => {
    expect(isApiResponse({ code: 0, data: null })).toBe(true);
    expect(isApiResponse({ code: 1002, data: null, message: '未认证' })).toBe(true);
  });

  it('rejects non-objects and objects without the envelope shape', () => {
    expect(isApiResponse(null)).toBe(false);
    expect(isApiResponse('ok')).toBe(false);
    expect(isApiResponse({ code: '0', data: null })).toBe(false);
    expect(isApiResponse({ code: 0 })).toBe(false);
  });
});

describe('unwrap', () => {
  it('returns data for a successful envelope, including null data', () => {
    expect(unwrap({ code: 0, data: { list: [1] } })).toEqual({ list: [1] });
    expect(unwrap({ code: 0, data: null })).toBeNull();
  });

  it('throws ApiError with backend message on business failure', () => {
    expect.assertions(4);
    try {
      unwrap({ code: 1002, message: '登录已过期', data: null });
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe(1002);
      expect((error as ApiError).message).toBe('登录已过期');
      expect((error as ApiError).response).toMatchObject({ code: 1002 });
    }
  });

  it('falls back to the code table when the backend omits message', () => {
    expect(() => unwrap({ code: 1001, data: null })).toThrow(API_ERROR_MESSAGES[1001]);
    expect(() => unwrap({ code: 424242, data: null })).toThrow('请求失败');
  });

  it('throws a dedicated error when the response is not an envelope', () => {
    expect.assertions(2);
    try {
      unwrap('<html>proxy error</html>');
    } catch (error) {
      expect((error as ApiError).code).toBe(NON_ENVELOPE_CODE);
      expect(messageOf(error)).toContain('响应不是预期的 JSON 信封');
    }
  });
});

describe('messageOf', () => {
  it('prefers ApiError / Error messages and falls back for unknown values', () => {
    expect(messageOf(new ApiError(1003, '没有操作权限'))).toBe('没有操作权限');
    expect(messageOf(new Error('boom'))).toBe('boom');
    expect(messageOf(new Error(''))).toBe('请求失败');
    expect(messageOf('plain string')).toBe('请求失败');
  });
});
