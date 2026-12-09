import { describe, expect, it } from 'vitest';
import type { AxiosResponse } from 'axios';
import {
  businessEnvelopeOf,
  businessErrorMessage,
} from '../../packages/request/src/request-client/preset-interceptors';

const axiosError = (status: number, data: unknown) =>
  Object.assign(new Error('Request failed'), {
    response: { status, data } as Partial<AxiosResponse>,
  });

describe('businessEnvelopeOf · 识别「带业务信封的 4xx」', () => {
  it('agent 的 404 + { code:1100 } 认成业务失败', () => {
    const error = axiosError(404, { code: 1100, message: 'conversation not found', data: null });
    // data 也要带出来：业务拒绝靠它给可操作信息（如 already_in_library 的 caseId）
    expect(businessEnvelopeOf(error)).toEqual({ code: 1100, message: 'conversation not found', data: null });
  });

  it('422 参数校验（code:1001 + data 明细）也算业务失败', () => {
    const error = axiosError(422, { code: 1001, message: '参数校验失败', data: [{ loc: ['body', 'title'] }] });
    expect(businessEnvelopeOf(error)).toEqual({
      code: 1001,
      message: '参数校验失败',
      data: [{ loc: ['body', 'title'] }],
    });
  });

  it('code 是字符串也认（后端偶有把 Long 序列化成字符串）', () => {
    expect(businessEnvelopeOf(axiosError(400, { code: '1001' }))).toEqual({ code: 1001, message: '' });
  });

  it('code 为 0 不算失败', () => {
    expect(businessEnvelopeOf(axiosError(200, { code: 0, data: {} }))).toBeNull();
  });

  it('失败信封的 data 原样保留（成功才走 data，失败只能挂在这）', () => {
    const error = axiosError(200, {
      code: 1200,
      message: '这个页面已经是一道题了',
      data: { captured: false, blocked: 'already_in_library', caseId: 'C-1' },
    });
    expect(businessEnvelopeOf(error)?.data).toEqual({
      captured: false,
      blocked: 'already_in_library',
      caseId: 'C-1',
    });
  });

  it('413 空 body / 网关 HTML 页 / 无响应体都不是业务信封', () => {
    expect(businessEnvelopeOf(axiosError(413, ''))).toBeNull();
    expect(businessEnvelopeOf(axiosError(502, '<html>Bad Gateway</html>'))).toBeNull();
    expect(businessEnvelopeOf(axiosError(504, null))).toBeNull();
    expect(businessEnvelopeOf(Object.assign(new Error('Network Error'), {}))).toBeNull();
  });
});

describe('businessErrorMessage · 4xx 的展示文案', () => {
  it('后端给了中文就用它（本地化优先）', () => {
    expect(businessErrorMessage({ code: 1001, message: '标题不能为空' })).toBe('标题不能为空');
  });

  it('后端只给英文时用中文码表，不把英文原文弹给用户', () => {
    const text = businessErrorMessage({ code: 1100, message: 'conversation not found' });
    expect(text).toBe('资源不存在或无权访问');
    expect(text).not.toContain('conversation not found');
  });

  it('1100 的文案不泄露「这个 id 是否存在」', () => {
    // 后端对「不存在」与「不属于你」返回同一个码，文案必须统一
    expect(businessErrorMessage({ code: 1100, message: '' })).toBe('资源不存在或无权访问');
  });

  it('未收录的码 + 英文 message：回落到 message（有总比没有强），不抛错', () => {
    expect(businessErrorMessage({ code: 7777, message: 'something odd' })).toBe('something odd');
  });

  it('未收录的码 + 没有 message：给通用兜底', () => {
    expect(businessErrorMessage({ code: 7777, message: '' })).toBe('操作未通过校验，请稍后重试');
  });

  it('1004 与 1003 语义不同：一个不该引导重登，一个该引导重登', () => {
    expect(businessErrorMessage({ code: 1004, message: '' })).toContain('联系管理员');
    expect(businessErrorMessage({ code: 1003, message: '' })).toContain('重新登录');
  });
});
