import { describe, expect, it } from 'vitest';
import { agentAssistantReply, agentFailureText, agentRunningHint } from '../../apps/editor/src/ai/agent/reply';

describe('agentAssistantReply', () => {
  it('成功时用 run.answer', () => {
    expect(agentAssistantReply({ phase: 'succeeded', answer: '已生成营收总览页面' })).toBe('已生成营收总览页面');
  });

  it('成功但没有 answer 时给可操作兜底', () => {
    expect(agentAssistantReply({ phase: 'succeeded', answer: '' })).toContain('应用到画布');
    expect(agentAssistantReply({ phase: 'succeeded', answer: '   ' })).toContain('应用到画布');
  });

  it('失败不产生气泡文案：错误由结果区告警块承担，避免同一句话出现两遍', () => {
    expect(agentAssistantReply({ phase: 'failed' })).toBe('');
  });

  it('取消与未结束不产出气泡文案', () => {
    expect(agentAssistantReply({ phase: 'cancelled' })).toBe('已取消这一轮。');
    expect(agentAssistantReply({ phase: 'running' })).toBe('');
    expect(agentAssistantReply({ phase: 'idle' })).toBe('');
  });
});

describe('agentFailureText', () => {
  it('回退链：errorMessage → run.error → 通用兜底', () => {
    expect(agentFailureText('连接中断', 'run.error')).toBe('连接中断');
    expect(agentFailureText('', 'run.error')).toBe('run.error');
    expect(agentFailureText(null, null)).toBe('这一轮执行失败，可以调整描述后重试。');
  });
});

describe('agentRunningHint', () => {
  it('本地流在跑时说「正在执行」', () => {
    expect(agentRunningHint({ streaming: true, polling: false, pollStoppedReason: '' })).toBe('Agent 正在执行…');
  });

  it('轮询历史 Run 时说明是「后台仍在运行」', () => {
    expect(agentRunningHint({ streaming: false, polling: true, pollStoppedReason: '' })).toBe(
      '后台仍在运行，正在同步进度…',
    );
  });

  it('轮询超时 / 过期后不再伪装成执行中', () => {
    expect(agentRunningHint({ streaming: false, polling: false, pollStoppedReason: 'timeout' })).toContain(
      '已停止自动同步',
    );
    expect(agentRunningHint({ streaming: false, polling: false, pollStoppedReason: 'expired' })).toContain('已过期');
  });

  it('兜底文案不会返回空串', () => {
    expect(agentRunningHint({ streaming: false, polling: false, pollStoppedReason: '' })).toBe('后台仍在运行');
  });
});
