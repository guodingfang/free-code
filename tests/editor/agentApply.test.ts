import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useEditorStore, usePageStore } from '../../packages/store/src';
import { normalizePageData } from '../../packages/store/src/modules/pageNormalize';
import { extractAgentSchema, toAgentResult } from '../../packages/ai/src/agent/result';

/** 与 AgentPanel 完全一致的路径：草稿 → normalizePageData → applyPageSchema */
function applyDraft(raw: unknown) {
  const draft = extractAgentSchema(toAgentResult(raw));
  if (!draft) return false;
  const normalized = normalizePageData({
    elements: draft.elements,
    elementsMap: draft.elementsMap,
    apis: draft.apis,
    variables: draft.variables,
    dicts: draft.dicts,
    overlays: draft.overlays,
    events: draft.events,
  });
  useEditorStore().applyPageSchema({
    elements: normalized.elements,
    elementsMap: normalized.elementsMap,
    apis: normalized.apis,
    variables: normalized.variables,
    dicts: normalized.dicts,
    overlays: normalized.overlays,
    events: normalized.events,
    config: draft.config,
    styleSetIds: draft.styleSetIds,
    replaceApis: true,
  });
  return true;
}

function pageSchema(overrides: Record<string, unknown> = {}) {
  return {
    elements: [{ id: 'root', type: 'Div', elements: [{ id: 'text', type: 'Text' }] }],
    elementsMap: {
      root: {
        id: 'root',
        type: 'Div',
        config: { style: { padding: '16px', margin: '8px' } },
      },
      text: { id: 'text', type: 'Text', config: { props: { content: '{{ variables.total }}' } } },
    },
    apis: { api_sales: { id: 'api_sales', name: '销售', sourceType: 'api', url: '/sales' } },
    variables: [{ name: 'total', defaultValue: 0, type: 'number', description: '营收合计' }],
    dicts: [{ dictType: 'status', dictTypeName: '状态', items: [{ code: 'done', label: '完成' }] }],
    config: { props: { apiPrefix: '/gateway', env: 'test' } },
    events: [{ name: 'onLoad', value: '' }],
    styleSetIds: ['set_1'],
    ...overrides,
  };
}

describe('Agent 草稿整页应用到画布', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('imports variables, dicts, config, events and style sets — not just the tree', () => {
    expect(applyDraft({ kind: 'page_draft', schema: pageSchema() })).toBe(true);

    const pageStore = usePageStore();
    expect(pageStore.elements.map((item) => item.id)).toEqual(['root']);
    expect(Object.keys(pageStore.elementsMap).sort()).toEqual(['root', 'text']);
    expect(pageStore.variables?.map((item) => item.name)).toEqual(['total']);
    expect(pageStore.dicts?.map((item) => item.dictType)).toEqual(['status']);
    expect(pageStore.config.props.apiPrefix).toBe('/gateway');
    expect(pageStore.config.props.env).toBe('test');
    expect(pageStore.events).toEqual([{ name: 'onLoad', value: '' }]);
    expect(pageStore.styleSetIds).toEqual(['set_1']);
    expect(Object.keys(pageStore.apis || {})).toEqual(['api_sales']);
  });

  it('seeds scopeStyle from style so the style panel keeps padding / margin', () => {
    applyDraft({ kind: 'page_draft', schema: pageSchema() });
    const entry = usePageStore().elementsMap.root;
    // 面板读 scopeStyle、渲染读 style：apply 时对齐，选中元素后面板才显示得出来、写回也不会覆盖
    expect(entry.config.scopeStyle).toEqual({ padding: '16px', margin: '8px' });
    expect(entry.config.style).toEqual({ padding: '16px', margin: '8px' });
  });

  it('keeps existing scopeStyle values while backfilling from style', () => {
    applyDraft({
      kind: 'page_draft',
      schema: pageSchema({
        elementsMap: {
          root: {
            id: 'root',
            type: 'Div',
            config: { style: { padding: '16px' }, scopeStyle: { margin: '4px' } },
          },
        },
      }),
    });
    expect(usePageStore().elementsMap.root.config.scopeStyle).toEqual({ margin: '4px', padding: '16px' });
  });

  it('replaces existing page assets instead of merging them', () => {
    applyDraft({ kind: 'page_draft', schema: pageSchema() });
    applyDraft({
      kind: 'page_draft',
      schema: pageSchema({
        apis: { api_stock: { id: 'api_stock', name: '库存', sourceType: 'api', url: '/stock' } },
        variables: [{ name: 'stock', defaultValue: 0 }],
        dicts: [],
        events: [],
        styleSetIds: [],
        config: { props: { env: 'prod' } },
      }),
    });

    const pageStore = usePageStore();
    // 旧接口必须消失：留着会继续 autoLoad 发请求
    expect(Object.keys(pageStore.apis || {})).toEqual(['api_stock']);
    expect(pageStore.variables?.map((item) => item.name)).toEqual(['stock']);
    expect(pageStore.dicts).toEqual([]);
    expect(pageStore.styleSetIds).toEqual([]);
    expect(pageStore.config.props.env).toBe('prod');
  });

  it('keeps existing config when the draft does not carry one', () => {
    const pageStore = usePageStore();
    pageStore.config.props.apiPrefix = '/keep-me';
    applyDraft({ kind: 'page_draft', schema: pageSchema({ config: undefined }) });
    expect(usePageStore().config.props.apiPrefix).toBe('/keep-me');
  });

  it('restores page assets together with the tree on undo', () => {
    const pageStore = usePageStore();
    pageStore.setVariables([{ name: 'before', defaultValue: 1, type: 'number', description: '' }]);
    pageStore.config.props.apiPrefix = '/before';
    pageStore.setApis({
      api_before: { id: 'api_before', name: '旧', sourceType: 'api', url: '/old', autoLoad: false },
    });

    applyDraft({ kind: 'page_draft', schema: pageSchema() });
    expect(usePageStore().variables?.map((item) => item.name)).toEqual(['total']);

    useEditorStore().undo();

    const restored = usePageStore();
    expect(restored.variables?.map((item) => item.name)).toEqual(['before']);
    expect(restored.config.props.apiPrefix).toBe('/before');
    expect(Object.keys(restored.apis || {})).toEqual(['api_before']);
    expect(restored.elements).toEqual([]);
  });

  it('returns null for drafts without a page structure', () => {
    expect(applyDraft({ kind: 'plan', artifacts: { plan: { sections: [] } } })).toBe(false);
    expect(applyDraft({ kind: 'page_draft', schema: { elements: [] } })).toBe(false);
  });
});
