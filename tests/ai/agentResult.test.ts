import { describe, expect, it } from 'vitest';
import {
  countSchemaElements,
  extractAgentDiff,
  extractAgentSchema,
  resolvePageSchema,
  toAgentResult,
} from '../../packages/ai/src/agent/result';

const schema = {
  elements: [
    {
      id: 'a',
      type: 'Div',
      elements: [
        { id: 'b', type: 'Text' },
        { id: 'c', type: 'Card', slots: [{ name: 'header', elements: [{ id: 'd', type: 'Text' }] }] },
      ],
    },
  ],
  elementsMap: {
    a: { id: 'a', type: 'Div' },
    b: { id: 'b', type: 'Text' },
    c: { id: 'c', type: 'Card' },
    d: { id: 'd', type: 'Text' },
  },
  apis: { api_1: {} },
  variables: [{ name: 'v1' }],
};

describe('toAgentResult', () => {
  it('reads the declared kind / summary / artifacts contract', () => {
    const result = toAgentResult({
      kind: 'page_draft',
      summary: {
        title: '已生成营收总览页面',
        validated: true,
        topLevelElementCount: 4,
        errorCount: 0,
        warningCount: 2,
      },
      artifacts: { planId: 'plan-1', schema },
    });
    expect(result?.kind).toBe('page_draft');
    expect(result?.summary).toEqual({
      title: '已生成营收总览页面',
      planId: 'plan-1',
      validated: true,
      topLevelElementCount: 4,
      errorCount: 0,
      warningCount: 2,
    });
    expect(result?.artifacts.schema).toEqual(schema);
  });

  it('keeps plan-specific summary fields', () => {
    const result = toAgentResult({
      kind: 'plan',
      summary: {
        planId: 'plan-2',
        confidence: 'medium',
        sectionCount: 4,
        citationCount: 7,
        openQuestionCount: 4,
        riskCount: 7,
      },
      artifacts: { planId: 'plan-2', plan: { sections: [] } },
    });
    expect(result?.summary).toMatchObject({ confidence: 'medium', sectionCount: 4, riskCount: 7 });
  });

  it('keeps search totals', () => {
    const result = toAgentResult({
      kind: 'search',
      summary: { total: 58, returned: 5, citationCount: 5 },
      artifacts: { citations: [{ documentTitle: '营收口径' }] },
    });
    expect(result?.summary).toMatchObject({ total: 58, returned: 5 });
    expect(result?.kind).toBe('search');
  });

  it('不把旧字段 elementCount 当成 topLevelElementCount（历史数据已迁移，不做回退）', () => {
    const result = toAgentResult({ agent: { kind: 'page_draft', summary: { elementCount: 3 } } });
    expect(result?.summary.topLevelElementCount).toBeUndefined();
    expect(result?.summary).not.toHaveProperty('elementCount');
  });

  it('drops unknown summary keys instead of leaking them into cards', () => {
    const result = toAgentResult({ kind: 'noop', summary: { title: 'ok', huge: { nested: true } } });
    expect(result?.summary).toEqual({ title: 'ok' });
  });

  it('returns null for empty or non-object payloads', () => {
    expect(toAgentResult(null)).toBeNull();
    expect(toAgentResult(undefined)).toBeNull();
    expect(toAgentResult({})).toBeNull();
    expect(toAgentResult('done')).toBeNull();
  });
});

describe('toAgentResult legacy compatibility', () => {
  it('infers page_draft from a bare schema', () => {
    const result = toAgentResult(schema);
    expect(result?.kind).toBe('page_draft');
    expect(result?.artifacts.schema).toEqual(schema);
    // 不在 summary 里编 topLevelElementCount：它是顶层数量语义，
    // 递归总数由展示层用 countSchemaElements(schema) 现算，两个数不能混进同一个字段
    expect(result?.summary.topLevelElementCount).toBeUndefined();
    expect(countSchemaElements(schema)).toBe(4);
  });

  it('infers page_draft from a { schema } wrapper', () => {
    const result = toAgentResult({ schema });
    expect(result?.kind).toBe('page_draft');
    expect(result?.artifacts.schema).toEqual(schema);
  });

  it('infers plan from sections and lifts planId', () => {
    const result = toAgentResult({ planId: 'plan-3', plan: { summary: '营收', sections: [{ id: 's1' }] } });
    expect(result?.kind).toBe('plan');
    expect(result?.summary.planId).toBe('plan-3');
    expect(result?.summary.sectionCount).toBeUndefined();
  });

  it('infers search from citations', () => {
    const result = toAgentResult({ citations: [{ chunkId: 'c1' }, { chunkId: 'c2' }] });
    expect(result?.kind).toBe('search');
    expect(result?.summary.citationCount).toBe(2);
  });

  it('falls back to noop for an unrecognised shape', () => {
    expect(toAgentResult({ something: 1 })?.kind).toBe('noop');
  });
});

describe('countSchemaElements', () => {
  it('counts nodes including named slots', () => {
    expect(countSchemaElements(schema)).toBe(4);
    expect(countSchemaElements({ elements: [] })).toBe(0);
  });
});

describe('extractAgentSchema', () => {
  it('returns the draft pieces from artifacts.schema', () => {
    const draft = extractAgentSchema(toAgentResult({ kind: 'page_draft', artifacts: { schema } }));
    expect(draft?.elements).toHaveLength(1);
    expect(Object.keys(draft?.elementsMap || {})).toHaveLength(4);
    expect(draft?.apis).toEqual({ api_1: {} });
    expect(draft?.variables).toHaveLength(1);
  });

  it('reports dropped overlays so the UI can warn', () => {
    const draft = extractAgentSchema(
      toAgentResult({
        kind: 'page_draft',
        artifacts: { schema: { ...schema, overlays: [{ id: 'o1', kind: 'modal' }] } },
      }),
    );
    expect(draft?.overlays).toHaveLength(1);
  });

  it('returns null for non page_draft results', () => {
    expect(extractAgentSchema(toAgentResult({ kind: 'plan', artifacts: { plan: { sections: [] } } }))).toBeNull();
    expect(extractAgentSchema(null)).toBeNull();
  });

  it('returns null when the schema is structurally incomplete', () => {
    expect(
      extractAgentSchema(toAgentResult({ kind: 'page_draft', artifacts: { schema: { elements: [] } } })),
    ).toBeNull();
  });
});

const rootNode = {
  id: 'root',
  type: 'Page',
  elements: [{ id: 'child', type: 'Text' }],
};

describe('resolvePageSchema · 后端三种页面形状', () => {
  it('accepts a standard page schema', () => {
    const draft = resolvePageSchema(schema);
    expect(draft?.shape).toBe('page');
    expect(draft?.elements).toHaveLength(1);
  });

  it('accepts { root: { elements, elementsMap } }', () => {
    const draft = resolvePageSchema({
      root: { elements: [{ id: 'a', type: 'Div' }], elementsMap: { a: { id: 'a', type: 'Div' } } },
    });
    expect(draft?.shape).toBe('root');
    expect(draft?.elements).toHaveLength(1);
    expect(Object.keys(draft?.elementsMap || {})).toEqual(['a']);
  });

  it('accepts a single root node (no array) and flattens it', () => {
    const draft = resolvePageSchema({ root: rootNode });
    expect(draft?.shape).toBe('node');
    expect(draft?.elements).toHaveLength(1);
    expect((draft?.elements[0] as any).id).toBe('root');
    expect(draft?.elements[0]).toEqual(rootNode);
  });

  it('accepts a bare node without root wrapper', () => {
    const draft = resolvePageSchema(rootNode);
    expect(draft?.shape).toBe('node');
    expect(draft?.elements).toHaveLength(1);
  });

  it('merges elementsMap from the wrapper and the root node', () => {
    const draft = resolvePageSchema({
      elementsMap: { outer: { id: 'outer', type: 'Div' } },
      root: { ...rootNode, elementsMap: { inner: { id: 'inner', type: 'Text' } } },
    });
    expect(Object.keys(draft?.elementsMap || {}).sort()).toEqual(['inner', 'outer']);
  });

  it('rejects empty / non-page payloads', () => {
    expect(resolvePageSchema({ elements: [] })).toBeNull();
    expect(resolvePageSchema({ root: { elements: [] } })).toBeNull();
    expect(resolvePageSchema({ foo: 1 })).toBeNull();
    expect(resolvePageSchema(null)).toBeNull();
  });
});

describe('toAgentResult · schema 位置与形状', () => {
  it('reads run.result.schema wrapped as root and keeps the original shape', () => {
    const result = toAgentResult({ kind: 'page_draft', summary: {}, schema: { root: rootNode } });
    expect(extractAgentSchema(result)?.elements).toHaveLength(1);
    // 摊平后 artifacts.schema 一定是 elements 数组，原始形状记在 schemaShape 上
    expect(result?.artifacts.schemaShape).toBe('node');
    expect(Array.isArray((result?.artifacts.schema as any).elements)).toBe(true);
  });

  it('reads run.result.page.schema', () => {
    const result = toAgentResult({ kind: 'page_draft', page: { schema } });
    expect(extractAgentSchema(result)?.shape).toBe('page');
  });

  it('canonicalises artifacts.schema so downstream sees elements/elementsMap', () => {
    const result = toAgentResult({ kind: 'page_draft', artifacts: { schema: { root: rootNode } } });
    const canonical = result?.artifacts.schema as Record<string, unknown>;
    expect(Array.isArray(canonical.elements)).toBe(true);
    expect(canonical.root).toBeUndefined();
    expect(result?.artifacts.schemaShape).toBe('node');
  });
});

describe('toAgentResult · 新版 result.agent 契约', () => {
  it('reads kind / summary / artifacts from result.agent', () => {
    const result = toAgentResult({
      agent: {
        kind: 'page_draft',
        summary: { validated: true, topLevelElementCount: 8 },
        artifacts: { schema, validation: { errors: [], warnings: [] } },
      },
    });
    expect(result?.kind).toBe('page_draft');
    expect(result?.summary.validated).toBe(true);
    expect(result?.summary.topLevelElementCount).toBe(8);
    expect(extractAgentSchema(result)?.elements).toHaveLength(1);
    expect((result?.artifacts.validation as any).errors).toEqual([]);
  });

  it('keeps legacy compatibility fields alongside result.agent', () => {
    const result = toAgentResult({
      agent: { kind: 'page_draft', summary: { topLevelElementCount: 4 } },
      schema,
    });
    // agent.artifacts 缺失时回退到兼容字段 result.schema
    expect(extractAgentSchema(result)?.elements).toHaveLength(1);
    expect(result?.summary.topLevelElementCount).toBe(4);
  });

  it('reads legacy top-level plan / citations when agent block is absent', () => {
    expect(toAgentResult({ plan: { sections: [{ id: 's1' }] } })?.kind).toBe('plan');
    expect(toAgentResult({ citations: [{ chunkId: 'c1' }] })?.kind).toBe('search');
  });

  it('falls back to inferring kind when result.agent has no kind', () => {
    const result = toAgentResult({ agent: { artifacts: { schema } } });
    expect(result?.kind).toBe('page_draft');
  });

  it('ignores a legacy text summary instead of treating it as an object', () => {
    const result = toAgentResult({ agent: { kind: 'plan', summary: '一段文字说明' } });
    expect(result?.summary).toEqual({});
  });
});

describe('page_modify · 页面修改快速路径', () => {
  const diff = {
    added: [{ id: 'new-1', type: 'LineChart', name: '趋势图' }],
    removed: [],
    modified: [{ id: 'title', type: 'Title', name: '标题' }],
  };

  it('reads kind + schema + diff from result.agent', () => {
    const result = toAgentResult({
      agent: {
        kind: 'page_modify',
        summary: { validated: true, topLevelElementCount: 5 },
        artifacts: { schema, diff },
      },
    });
    expect(result?.kind).toBe('page_modify');
    expect(extractAgentSchema(result)?.elements).toHaveLength(1);
    expect(extractAgentDiff(result)).toEqual({
      added: [{ id: 'new-1', type: 'LineChart', name: '趋势图' }],
      removed: [],
      modified: [{ id: 'title', type: 'Title', name: '标题' }],
    });
  });

  it('infers page_modify from a diff when kind is absent', () => {
    const result = toAgentResult({ schema, diff });
    expect(result?.kind).toBe('page_modify');
  });

  it('returns null diff when the run carried none', () => {
    expect(extractAgentDiff(toAgentResult({ kind: 'page_draft', artifacts: { schema } }))).toBeNull();
    expect(
      extractAgentDiff(toAgentResult({ agent: { kind: 'page_modify', artifacts: { schema, diff: { added: [] } } } })),
    ).toBeNull();
    expect(extractAgentDiff(null)).toBeNull();
  });

  it('drops diff entries without an id', () => {
    const result = toAgentResult({
      agent: { kind: 'page_modify', artifacts: { schema, diff: { added: [{ type: 'Div' }, { id: 'ok' }] } } },
    });
    expect(extractAgentDiff(result)?.added).toEqual([{ id: 'ok', type: '', name: 'ok' }]);
  });
});
