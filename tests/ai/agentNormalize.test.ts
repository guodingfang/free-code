import { describe, expect, it } from 'vitest';
import {
  toAgentConversation,
  toAgentConversationDetail,
  toAgentConversationList,
  toAgentRun,
  toAgentRunStatus,
  toAgentStep,
} from '../../packages/ai/src/agent/normalize';

describe('toAgentRunStatus', () => {
  it('accepts the four documented statuses', () => {
    expect(toAgentRunStatus('running')).toBe('running');
    expect(toAgentRunStatus('succeeded')).toBe('succeeded');
    expect(toAgentRunStatus('failed')).toBe('failed');
    expect(toAgentRunStatus('cancelled')).toBe('cancelled');
  });

  it('falls back to failed for unknown values so the UI stops spinning', () => {
    expect(toAgentRunStatus('queued')).toBe('failed');
    expect(toAgentRunStatus(undefined)).toBe('failed');
  });
});

describe('toAgentStep', () => {
  it('maps latency_ms and keeps the declaration order', () => {
    expect(toAgentStep({ index: 2, tool: 'generate_page', status: 'succeeded', latency_ms: '61200' })).toEqual({
      index: 2,
      tool: 'generate_page',
      status: 'succeeded',
      detail: null,
      latencyMs: 61200,
    });
  });

  it('falls back to the running counter when index is missing', () => {
    expect(toAgentStep({ tool: 'get_page' }, 3).index).toBe(3);
    expect(toAgentStep({ tool: 'get_page' }).latencyMs).toBeNull();
  });
});

describe('toAgentRun', () => {
  const wire = {
    id: 12345,
    user_id: 1,
    goal: '营收总览',
    page_id: '2103034169192497154',
    status: 'succeeded',
    steps: [
      { index: 1, tool: 'plan_page', status: 'succeeded', latency_ms: 18800 },
      { index: 2, tool: 'generate_page', status: 'succeeded', latency_ms: 61200 },
    ],
    result: { elements: [], elementsMap: {} },
    answer: '完成',
    approval_required: true,
    saved_page_id: null,
    published: false,
    created_at: '2026-11-16T03:00:21.078242+00:00',
    error: null,
  };

  it('converts snake_case fields and Long ids to strings', () => {
    const run = toAgentRun(wire);
    expect(run).not.toBeNull();
    expect(run?.id).toBe('12345');
    expect(run?.userId).toBe('1');
    expect(run?.pageId).toBe('2103034169192497154');
    expect(run?.approvalRequired).toBe(true);
    expect(run?.savedPageId).toBeNull();
    expect(run?.steps.map((step) => step.latencyMs)).toEqual([18800, 61200]);
  });

  it('returns null when the id is missing', () => {
    expect(toAgentRun(null)).toBeNull();
    expect(toAgentRun({ goal: 'x' })).toBeNull();
  });

  it('treats absent optional fields as safe defaults', () => {
    const run = toAgentRun({ id: 'run-1' });
    expect(run).toMatchObject({
      goal: '',
      pageId: null,
      steps: [],
      answer: '',
      approvalRequired: false,
      savedPageId: null,
      published: false,
      error: null,
    });
  });
});

describe('toAgentConversation', () => {
  it('converts snake_case ids and falls back updatedAt to createdAt', () => {
    const conversation = toAgentConversation({
      id: 42,
      title: '营收总览改版',
      page_id: '2116091024491933698',
      last_run_id: null,
      created_at: '2026-11-16T03:00:21Z',
    });
    expect(conversation).toEqual({
      id: '42',
      title: '营收总览改版',
      pageId: '2116091024491933698',
      lastRunId: null,
      createdAt: '2026-11-16T03:00:21Z',
      updatedAt: '2026-11-16T03:00:21Z',
    });
  });

  it('drops entries without an id', () => {
    expect(toAgentConversation({ title: 'x' })).toBeNull();
    expect(toAgentConversation(null)).toBeNull();
  });
});

describe('toAgentConversationList', () => {
  it('coerces total/page and keeps order', () => {
    const result = toAgentConversationList({
      list: [
        { id: 'c1', title: 'A' },
        { id: 'c2', title: 'B' },
      ],
      total: '2',
      page: '1',
      pageSize: '20',
    });
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
    expect(result.list.map((item) => item.id)).toEqual(['c1', 'c2']);
  });

  it('defaults an empty payload', () => {
    expect(toAgentConversationList(null)).toEqual({ list: [], total: 0, page: 1, pageSize: 0 });
  });
});

describe('toAgentConversationDetail', () => {
  it('maps conversation + messages and skips malformed messages', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1', title: '营收', page_id: null, last_run_id: 'r1' },
      messages: [
        { role: 'user', content: '生成营收页面' },
        { role: 'assistant', content: '已完成' },
        { role: 'assistant', content: '' },
        { content: '缺少 role' },
      ],
    });
    expect(detail?.conversation.lastRunId).toBe('r1');
    expect(detail?.messages.map((item) => item.content)).toEqual(['生成营收页面', '已完成']);
  });

  it('returns null without a usable conversation', () => {
    expect(toAgentConversationDetail(null)).toBeNull();
    expect(toAgentConversationDetail({ messages: [] })).toBeNull();
  });
});

describe('toAgentConversationDetail · 消息 runId', () => {
  it('消息带 run_id / runId 时透出，用于回看该轮结果', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [
        { role: 'user', content: '生成营收页面' },
        { role: 'assistant', content: '已完成', run_id: 'run-1' },
        { role: 'assistant', content: '已调整', runId: 222 },
      ],
    });
    expect(detail?.messages[0].runId).toBeUndefined();
    expect(detail?.messages[1].runId).toBe('run-1');
    expect(detail?.messages[2].runId).toBe('222');
  });

  it('没有 runId 时不影响其他字段', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [{ role: 'assistant', content: '已完成' }],
    });
    expect(detail?.messages[0]).toEqual({ id: '', role: 'assistant', content: '已完成', createdAt: '' });
  });
});

describe('会话消息与详情 · 2026-11 新增字段', () => {
  it('解析 kind / summary / run_status，历史气泡不用再查 Run', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [
        {
          role: 'assistant',
          content: '已生成页面草稿：「营收总览」，4 个区块',
          run_id: 'r1',
          kind: 'page_draft',
          run_status: 'succeeded',
          summary: {
            pageName: '营收总览',
            blockCount: 4,
            blockNames: ['筛选区', '指标卡'],
            topLevelElementCount: 1,
            validated: true,
            errorCount: 0,
            warningCount: 0,
          },
        },
      ],
      last_run_status: 'succeeded',
    });
    const message = detail?.messages[0];
    expect(message?.kind).toBe('page_draft');
    expect(message?.runStatus).toBe('succeeded');
    expect(message?.summary?.pageName).toBe('营收总览');
    expect(message?.summary?.blockNames).toEqual(['筛选区', '指标卡']);
    expect(detail?.lastRunStatus).toBe('succeeded');
  });

  it('page_modify 的 diffCount 也能解析', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [{ role: 'assistant', content: '已修改', kind: 'page_modify', summary: { diffCount: 3 } }],
    });
    expect(detail?.messages[0].summary?.diffCount).toBe(3);
  });

  it('升级前的历史消息（只有 run_id + 一句话）不会塞进空字段', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [{ role: 'assistant', content: '旧的摘要', run_id: 'r0' }],
    });
    expect(detail?.messages[0]).toEqual({ id: '', role: 'assistant', content: '旧的摘要', createdAt: '', runId: 'r0' });
    expect(detail?.lastRunStatus).toBeUndefined();
  });

  it('未知 kind / status 直接丢掉，不污染展示层', () => {
    const detail = toAgentConversationDetail({
      conversation: { id: 'c1' },
      messages: [{ role: 'assistant', content: 'x', kind: 'unknown_kind', run_status: 'weird' }],
      last_run_status: 'weird',
    });
    expect(detail?.messages[0].kind).toBeUndefined();
    expect(detail?.messages[0].runStatus).toBeUndefined();
    expect(detail?.lastRunStatus).toBeUndefined();
  });
});
