import { describe, expect, it } from 'vitest';
import type { EventType } from '../../packages/types/src/index';
import { eventToFlow, flowToEvent } from '../../packages/flow/src/utils/flowConverter';

const event = {
  eventName: 'click',
  nickName: '点击',
  actions: [
    { type: 'callApi', params: { apiId: 'a1' }, continueOnError: true },
    { type: 'message', params: { content: 'done' } },
  ],
} as unknown as EventType;

describe('flowConverter', () => {
  it('round-trips the whole action, not just type / params', () => {
    const { nodes, edges } = eventToFlow(event);
    // 只保留 type/params 会把 continueOnError 丢掉，动作链的容错语义就变了
    expect(flowToEvent(nodes, edges, event).actions).toEqual(event.actions);
  });

  it('keeps the trigger nickname and falls back when the trigger is gone', () => {
    const { nodes, edges } = eventToFlow(event);
    expect(flowToEvent(nodes, edges, event).nickName).toBe('点击');
    expect(flowToEvent([], [], event)).toBe(event);
  });
});
