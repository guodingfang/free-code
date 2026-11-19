import { describe, expect, it } from 'vitest';
import { toAgentResult } from '../../packages/ai/src/agent/result';
import { buildSchemaOutline, describeAgentResult } from '../../apps/editor/src/ai/agent/resultSummary';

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
  variables: [{ name: 'v1' }, { name: 'v2' }],
  dicts: [{ dictType: 'status' }],
};

function describeResult(raw: unknown) {
  return describeAgentResult(toAgentResult(raw));
}

describe('describeAgentResult · page_draft', () => {
  it('shows component count and validation summary', () => {
    const display = describeResult({
      kind: 'page_draft',
      summary: { validated: true, errorCount: 0, warningCount: 2 },
      artifacts: { schema },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(display?.kind).toBe('page_draft');
    expect(map['组件']).toBe('4 个组件');
    expect(map['结构校验']).toBe('通过');
    expect(map['错误 / 警告']).toBe('0 / 2');
    expect(map['接口 / 变量']).toBe('1 / 2');
    expect(display?.canApply).toBe(true);
  });

  it('counts elements when the summary omits it', () => {
    const display = describeResult({ kind: 'page_draft', artifacts: { schema } });
    expect(display?.rows.find((row) => row.label === '组件')?.value).toBe('4 个组件');
  });

  it('blocks applying when the structure is incomplete', () => {
    const display = describeResult({ kind: 'page_draft', artifacts: { schema: { elements: [] } } });
    expect(display?.canApply).toBe(false);
    expect(display?.applyBlockedReason).toContain('没有识别到可渲染的页面结构');
  });

  it('surfaces validation messages as notes', () => {
    const display = describeResult({
      kind: 'page_draft',
      artifacts: {
        schema,
        validation: { errors: [{ code: 'E1', message: '未知组件 Foo' }], warnings: [{ message: '缺少接口' }] },
      },
    });
    expect(display?.notes).toEqual(['未知组件 Foo', '缺少接口']);
  });

  it('accepts a legacy bare schema as a draft', () => {
    const display = describeResult(schema);
    expect(display?.kind).toBe('page_draft');
    expect(display?.canApply).toBe(true);
  });
});

describe('describeAgentResult · other kinds', () => {
  it('renders plan counts', () => {
    const display = describeResult({
      kind: 'plan',
      summary: { confidence: 'medium', sectionCount: 4, citationCount: 7, openQuestionCount: 2, riskCount: 3 },
      artifacts: { plan: { sections: [], risks: ['指标口径待确认'] } },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['置信度']).toBe('medium');
    expect(map['章节']).toBe('4 个章节');
    expect(map['待确认 / 风险']).toBe('2 / 3');
    expect(display?.notes).toContain('指标口径待确认');
    expect(display?.canApply).toBe(false);
  });

  it('renders search totals and citations', () => {
    const display = describeResult({
      kind: 'search',
      summary: { total: 58, returned: 5, citationCount: 2 },
      artifacts: { citations: [{ documentTitle: '营收口径', reason: '同名指标' }, { chunkId: 'c2' }] },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['命中']).toBe('58 条');
    expect(map['返回']).toBe('5 条');
    expect(display?.citations[0]).toEqual({ title: '营收口径', reason: '同名指标' });
    // 只有 chunkId 时补「切块」前缀：裸 id 看不出是什么
    expect(display?.citations[1].title).toBe('切块 c2');
  });

  it('caps citations at eight entries', () => {
    const citations = Array.from({ length: 12 }, (_, index) => ({ documentTitle: `doc-${index}` }));
    const display = describeResult({ kind: 'search', artifacts: { citations } });
    expect(display?.citations).toHaveLength(8);
  });

  it('renders collection sizes for components / metrics', () => {
    expect(describeResult({ kind: 'components', artifacts: { components: [{}, {}] } })?.rows).toEqual([
      { label: '条目', value: '2 条' },
    ]);
    expect(describeResult({ kind: 'metrics', artifacts: { metrics: [{}] } })?.rows).toEqual([
      { label: '条目', value: '1 条' },
    ]);
  });

  it('returns an empty-row display for noop', () => {
    const display = describeResult({ kind: 'noop' });
    expect(display?.kind).toBe('noop');
    expect(display?.rows).toEqual([]);
    expect(display?.canApply).toBe(false);
  });

  it('explains a get_page only run instead of silently hiding the button', () => {
    const result = toAgentResult({ kind: 'page_draft', summary: {} });
    const display = describeAgentResult(result, [
      { index: 1, tool: 'get_page', status: 'succeeded', detail: null, latencyMs: 100 },
    ]);
    expect(display?.canApply).toBe(false);
    expect(display?.applyBlockedReason).toContain('只做了查询');
    expect(display?.applyLabel).toBe('载入到画布');
  });

  it('labels a generated draft as apply', () => {
    const result = toAgentResult({ kind: 'page_draft', artifacts: { schema } });
    const display = describeAgentResult(result, [
      { index: 1, tool: 'plan_page', status: 'succeeded', detail: null, latencyMs: 100 },
      { index: 2, tool: 'generate_page', status: 'succeeded', detail: null, latencyMs: 100 },
    ]);
    expect(display?.applyLabel).toBe('应用到画布');
    expect(display?.canApply).toBe(true);
  });

  it('applies a root-wrapped schema and reports the flattening', () => {
    const display = describeResult({
      kind: 'page_draft',
      artifacts: { schema: { root: { id: 'root', type: 'Page', elements: [{ id: 'a', type: 'Text' }] } } },
    });
    expect(display?.canApply).toBe(true);
    expect(display?.schemaShape).toBe('node');
  });

  it('returns null without a result', () => {
    expect(describeAgentResult(null)).toBeNull();
  });
});

describe('describeAgentResult · page_modify（修改快速路径）', () => {
  const modifiedSchema = {
    ...schema,
    elements: [{ id: 'a', type: 'Div' }],
    elementsMap: { a: { id: 'a', type: 'Div' } },
  };

  it('可以用到画布，并显示改动计数', () => {
    const display = describeResult({
      agent: {
        kind: 'page_modify',
        summary: { topLevelElementCount: 1 },
        artifacts: {
          schema: modifiedSchema,
          diff: {
            added: [{ id: 'n1', type: 'Text', name: '文本' }],
            removed: [{ id: 'r1', type: 'Text', name: '旧文本' }],
            modified: [{ id: 'a', type: 'Div', name: '容器' }],
          },
        },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(display?.kind).toBe('page_modify');
    expect(display?.canApply).toBe(true);
    expect(map['改动']).toBe('+1 / ~1 / -1');
  });

  it('modify_page 也算生成动作：不判成只读运行', () => {
    const result = toAgentResult({
      agent: { kind: 'page_modify', artifacts: { schema: modifiedSchema } },
    });
    const display = describeAgentResult(result, [
      { index: 1, tool: 'modify_page', status: 'succeeded', detail: null, latencyMs: 1200 },
    ]);
    expect(display?.canApply).toBe(true);
    expect(display?.applyBlockedReason).toBe('');
    expect(display?.applyLabel).toBe('应用到画布');
  });

  it('没有 diff 时不渲染改动行', () => {
    const display = describeResult({ agent: { kind: 'page_modify', artifacts: { schema: modifiedSchema } } });
    expect(display?.rows.some((row) => row.label === '改动')).toBe(false);
  });
});

describe('buildSchemaOutline', () => {
  const tree = {
    elements: [
      {
        id: 'root',
        type: 'Div',
        elements: [
          { id: 'title', type: 'Title' },
          { id: 'card', type: 'Card', slots: [{ name: 'header', elements: [{ id: 'head', type: 'Text' }] }] },
        ],
      },
    ],
    elementsMap: {
      root: { id: 'root', type: 'Div', name: '根容器' },
      title: { id: 'title', type: 'Title', name: '标题' },
      card: { id: 'card', type: 'Card', name: '卡片' },
      head: { id: 'head', type: 'Text', name: '头部文案' },
    },
  };

  it('把结构摊成带缩进层级的列表，名字优先取 elementsMap', () => {
    const outline = buildSchemaOutline(tree);
    expect(outline.map((node) => [node.name, node.type, node.depth])).toEqual([
      ['根容器', 'Div', 1],
      ['标题', 'Title', 2],
      ['卡片', 'Card', 2],
      ['头部文案', 'Text', 3],
    ]);
  });

  it('具名插槽的子节点标出 slot 名', () => {
    const outline = buildSchemaOutline(tree);
    expect(outline[3].slot).toBe('header');
    expect(outline[0].slot).toBeUndefined();
  });

  it('限制节点数，避免超大页面把 DOM 撑爆', () => {
    expect(buildSchemaOutline(tree, 2)).toHaveLength(2);
  });

  it('空 schema / 缺 id 的节点被跳过', () => {
    expect(buildSchemaOutline(null)).toEqual([]);
    expect(buildSchemaOutline({ elements: [{ type: 'Div' }], elementsMap: {} })).toEqual([]);
  });
});

describe('2026-11 契约：page_modify 无校验 / warnings / 引用正文', () => {
  const modifySchema = {
    ...schema,
    elements: [{ id: 'a', type: 'Div' }],
    elementsMap: { a: { id: 'a', type: 'Div' } },
  };

  it('page_modify 也展示结构校验（两种 kind 走同一个校验器）', () => {
    const display = describeResult({
      agent: {
        kind: 'page_modify',
        summary: { topLevelElementCount: 1, validated: true, errorCount: 0, warningCount: 1 },
        artifacts: { schema: modifySchema, diff: { added: [], removed: [], modified: [] } },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['结构校验']).toBe('通过');
    expect(map['错误 / 警告']).toBe('0 / 1');
    expect(display?.notes.some((note) => note.includes('未开启结构校验'))).toBe(false);
  });

  it('校验关闭（字段整体缺省）时既不显示「通过」也不显示「未通过」', () => {
    const display = describeResult({
      agent: {
        kind: 'page_modify',
        // 后端在校验关闭时连 validated / 计数 / validation 一起不下发
        summary: { topLevelElementCount: 1 },
        artifacts: { schema: modifySchema, diff: { added: [], removed: [], modified: [] } },
      },
    });
    const labels = (display?.rows || []).map((row) => row.label);
    expect(labels).not.toContain('结构校验');
    expect(labels).not.toContain('错误 / 警告');
    expect(display?.notes.some((note) => note.includes('未开启结构校验'))).toBe(true);
  });

  it('校验未通过（false + 计数 0）与「缺省」区分开', () => {
    const display = describeResult({
      agent: {
        kind: 'page_draft',
        summary: { validated: false, errorCount: 2, warningCount: 0 },
        artifacts: { schema },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['结构校验']).toBe('未通过');
    expect(map['错误 / 警告']).toBe('2 / 0');
  });

  it('page_draft 仍然展示校验结论', () => {
    const display = describeResult({
      agent: {
        kind: 'page_draft',
        summary: { validated: true, errorCount: 0, warningCount: 0 },
        artifacts: { schema },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['结构校验']).toBe('通过');
    expect(map['错误 / 警告']).toBe('0 / 0');
  });

  it('检索降级的 warnings 必须出现在提示里', () => {
    const display = describeResult({
      agent: {
        kind: 'plan',
        summary: { warnings: ['该页面未关联知识文档，已改用全库检索补充引用'] },
        artifacts: { plan: { sections: [] } },
      },
    });
    expect(display?.notes).toContain('该页面未关联知识文档，已改用全库检索补充引用');
  });

  it('引用带出 snippet / headingPath', () => {
    const display = describeResult({
      agent: {
        kind: 'search',
        summary: { total: 3, returned: 1 },
        artifacts: {
          citations: [
            {
              chunkId: '2119673120003121154',
              documentId: '2119673119680159745',
              documentTitle: '营收总览-指标口径',
              headingPath: '营收总览指标口径 > 1. 指标清单',
              reason: '指标清单表格',
              snippet: '|code|名称|单位| … |REV_TOTAL_FEE|持仓总电费|元|month|',
            },
          ],
        },
      },
    });
    expect(display?.citations[0]).toEqual({
      title: '营收总览-指标口径',
      reason: '指标清单表格',
      headingPath: '营收总览指标口径 > 1. 指标清单',
      documentId: '2119673119680159745',
      snippet: '|code|名称|单位| … |REV_TOTAL_FEE|持仓总电费|元|month|',
    });
  });

  it('只有 chunkId 的旧引用回退成「切块 N」，不留空标题', () => {
    const display = describeResult({
      agent: { kind: 'search', summary: {}, artifacts: { citations: [{ chunkId: 42 }] } },
    });
    expect(display?.citations[0].title).toBe('切块 42');
  });
});

describe('topLevelElementCount 口径：后端只给顶层数量', () => {
  const nested = {
    elements: [
      {
        id: 'page',
        type: 'PageContainer',
        elements: [
          { id: 'a', type: 'Div' },
          { id: 'b', type: 'Div' },
        ],
      },
    ],
    elementsMap: {
      page: { id: 'page', type: 'PageContainer', name: '单页容器' },
      a: { id: 'a', type: 'Div', name: 'A' },
      b: { id: 'b', type: 'Div', name: 'B' },
    },
  };

  it('组件数按 schema 递归算，不拿 topLevelElementCount(=1) 当组件数', () => {
    const display = describeResult({
      agent: {
        kind: 'page_draft',
        // 真实后端：顶层只有 1 个 PageContainer
        summary: { topLevelElementCount: 1, blockCount: 2, blockNames: ['筛选区', '指标卡'] },
        artifacts: { schema: nested },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['组件']).toBe('3 个组件');
    expect(map['区块']).toBe('筛选区、指标卡');
  });

  it('区块名过多时只给数量，避免撑破一行', () => {
    const display = describeResult({
      agent: {
        kind: 'page_draft',
        summary: { blockCount: 6, blockNames: ['一', '二', '三', '四', '五', '六'] },
        artifacts: { schema: nested },
      },
    });
    const map = Object.fromEntries((display?.rows || []).map((row) => [row.label, row.value]));
    expect(map['区块']).toBe('6 个');
  });
});

describe('validation 新结构（doc §1.4）', () => {
  it('errors / warnings 取 message，忽略 code / severity / target', () => {
    const display = describeResult({
      agent: {
        kind: 'page_draft',
        summary: { validated: true, errorCount: 0, warningCount: 2 },
        artifacts: {
          schema,
          validation: {
            validated: true,
            errors: [],
            warnings: [
              { code: 'CONTRACT_STYLE_DEFAULTED', severity: 'info', target: 'style', message: '样式使用默认值' },
              { code: 'UNKNOWN_PROP', severity: 'warn', target: 'props', message: '未知属性已忽略' },
            ],
            catalogCoverage: 0.92,
          },
        },
      },
    });
    expect(display?.notes).toContain('样式使用默认值');
    expect(display?.notes).toContain('未知属性已忽略');
    // code / severity 不该泄漏成用户可见文字
    expect(display?.notes.join(' ')).not.toContain('CONTRACT_STYLE_DEFAULTED');
  });

  it('校验关闭：validation 与三个计数器整体缺省，不显示「0 个错误」', () => {
    const display = describeResult({
      agent: { kind: 'page_draft', summary: { pageName: '营收总览' }, artifacts: { schema } },
    });
    const labels = (display?.rows || []).map((row) => row.label);
    expect(labels).not.toContain('结构校验');
    expect(labels).not.toContain('错误 / 警告');
    expect(display?.notes.some((note) => note.includes('未开启结构校验'))).toBe(true);
  });
});
