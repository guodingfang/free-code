import { describe, expect, it } from 'vitest';
import type { PageVariable } from '../../packages/types/src/index';
import {
  buildActionContext,
  formatActionPreview,
  normalizeActionDraft,
  parseActionDraft,
} from '../../packages/ai/src/drafts/actionDraft';

const APIS = {
  api_1: { name: '设备列表', method: 'POST', url: '/device/page', requestArgs: { args: { page: 1, size: 20 } } },
  api_2: { name: '字典', method: 'GET', url: '/dict' },
} as any;

const VARIABLES: PageVariable[] = [
  { name: 'searchParams', type: 'object', description: '', defaultValue: { size: 20 } },
  { name: 'userId', type: 'string', description: '', defaultValue: '' },
];

describe('normalizeActionDraft', () => {
  it('rebuilds callApi params and normalizes messages', () => {
    const parsed = normalizeActionDraft(
      {
        actions: [
          {
            type: 'callApi',
            params: {
              apiId: 'api_1',
              args: { 'searchParams.size': '{{ vars.searchParams.size }}', flag: true, bad: { nested: 1 } },
              argModes: { 'searchParams.size': 'body', missing: 'query' },
            },
          },
          { type: 'message', params: { content: '查询完成', type: 'weird' } },
        ],
      },
      APIS,
      VARIABLES,
    );

    const draft = parsed.value as { items: any[] };
    expect(draft.items[0].action).toEqual({
      type: 'callApi',
      params: {
        apiId: 'api_1',
        args: { 'searchParams.size': '{{ vars.searchParams.size }}', flag: true },
        argModes: { 'searchParams.size': 'body' },
      },
    });
    expect(draft.items[0].summary).toContain('设备列表');
    expect(draft.items[1].action.params).toEqual({ type: 'success', content: '查询完成' });
  });

  it('drops actions that reference unknown APIs or lack required params', () => {
    const parsed = normalizeActionDraft(
      {
        actions: [
          { type: 'callApi', params: { apiId: 'ghost' } },
          { type: 'refresh', params: {} },
          { type: 'message', params: { content: '' } },
          { type: 'message', params: { content: '已保存' } },
        ],
      },
      APIS,
      VARIABLES,
    );

    const draft = parsed.value as { items: any[] };
    expect(draft.items).toHaveLength(1);
    expect(draft.items[0].action.params.content).toBe('已保存');
    expect(parsed.warnings?.[0]).toContain('3 个动作');
  });

  it('filters reset paths to known variables and drops covered descendants', () => {
    const parsed = normalizeActionDraft(
      {
        actions: [
          {
            type: 'resetVariable',
            params: { paths: ['searchParams', 'searchParams.size', 'ghost', 'userId.first'] },
            continueOnError: true,
          },
        ],
      },
      APIS,
      VARIABLES,
    );

    expect((parsed.value as any).items[0].action).toEqual({
      type: 'resetVariable',
      params: { paths: ['searchParams', 'userId.first'] },
      continueOnError: true,
    });
  });

  it('caps the chain at 20 actions and accepts a bare array', () => {
    const raw = Array.from({ length: 25 }, () => ({ type: 'message', params: { content: '提示' } }));
    const parsed = normalizeActionDraft(raw, APIS, VARIABLES);
    expect((parsed.value as { items: any[] }).items).toHaveLength(20);
  });

  it('rejects empty or unusable chains', () => {
    expect(normalizeActionDraft({ actions: [] }, APIS, VARIABLES).error).toContain('actions');
    const unusable = normalizeActionDraft({ actions: [{ type: 'nope' }] }, APIS, VARIABLES);
    expect(unusable.error).toContain('可执行的动作');
    expect(normalizeActionDraft('text', APIS, VARIABLES).error).toContain('JSON');
  });
});

describe('parseActionDraft', () => {
  it('prefers the structured schema', () => {
    const parsed = parseActionDraft(
      {
        content: '{"actions":[{"type":"message","params":{"content":"正文"}}]}',
        result: { schema: { actions: [{ type: 'callApi', params: { apiId: 'api_2' } }] } },
      } as any,
      APIS,
      VARIABLES,
    );
    expect((parsed.value as any).items[0].action.params.apiId).toBe('api_2');
  });

  it('extracts JSON from a fenced block', () => {
    const parsed = parseActionDraft(
      { content: '说明\n```json\n{"actions":[{"type":"refresh","params":{"apiId":"api_1"}}]}\n```', result: {} } as any,
      APIS,
      VARIABLES,
    );
    expect((parsed.value as any).items[0].action).toEqual({ type: 'refresh', params: { apiId: 'api_1' } });
  });

  it('does not fabricate actions from plain text', () => {
    const parsed = parseActionDraft({ content: '点击后查询列表', result: {} } as any, APIS, VARIABLES);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('formatActionPreview', () => {
  it('numbers the chain and prefixes the explanation', () => {
    const preview = formatActionPreview({
      explanation: '先重置再查询',
      items: [
        { action: { type: 'resetVariable', params: { paths: ['searchParams'] } }, summary: '重置变量 searchParams' },
        { action: { type: 'message', params: { content: '完成', type: 'success' } }, summary: '提示（success）：完成' },
      ],
    });
    expect(preview).toBe('先重置再查询\n\n1. 重置变量 searchParams\n2. 提示（success）：完成');
    expect(formatActionPreview(null)).toBe('没有可应用的动作');
  });
});

describe('buildActionContext', () => {
  it('projects the element, event, APIs, variables and a copy of the current chain', () => {
    const currentActions = [{ type: 'message', params: { content: '旧提示', type: 'info' } }] as any[];
    const context = buildActionContext({
      element: { id: 'el_1', type: 'Button', name: '查询' },
      event: { eventName: 'click', label: '点击事件' },
      currentActions,
      apis: APIS,
      variables: VARIABLES,
    });

    expect(context.element).toEqual({ id: 'el_1', type: 'Button', name: '查询' });
    expect(context.event).toEqual({ eventName: 'click', label: '点击事件' });
    expect((context.apis as any[])[0]).toMatchObject({
      apiId: 'api_1',
      name: '设备列表',
      method: 'POST',
      args: [
        { key: 'page', value: '1' },
        { key: 'size', value: '20' },
      ],
    });
    expect(context.variables).toHaveLength(2);
    expect(context.actionSchema).toBeTruthy();

    (context.currentActions as any[])[0].params.content = '改动';
    expect(currentActions[0].params.content).toBe('旧提示');
  });

  it('caps the API and variable lists', () => {
    const apis = Object.fromEntries(
      Array.from({ length: 70 }, (_, index) => [`api_${index}`, { name: `接口 ${index}`, method: 'GET' }]),
    ) as any;
    const variables = Array.from({ length: 60 }, (_, index) => ({
      name: `v${index}`,
      type: 'string',
      description: '',
      defaultValue: '',
    })) as PageVariable[];

    const context = buildActionContext({
      element: null,
      event: { eventName: 'click', label: '点击' },
      apis,
      variables,
    });

    expect(context.apis).toHaveLength(60);
    expect(context.variables).toHaveLength(50);
    expect(context.element).toBeNull();
  });
});
