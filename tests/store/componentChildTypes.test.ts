import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { NO_CHILD_COMPONENT_TYPE } from '../../packages/types/src/index';
import { useComponentStore } from '../../packages/store/src/modules/component';

function setup(configs: Array<{ type: string; childTypes?: unknown }>) {
  setActivePinia(createPinia());
  const store = useComponentStore();
  store.setConfigs(configs as never);
  return store;
}

describe('component store 子组件限制', () => {
  it('null / 空列表表示不限制', () => {
    const store = setup([
      { type: 'Flex', childTypes: null },
      { type: 'Grid', childTypes: [] },
    ]);
    expect(store.isChildAllowed('Flex', 'Input')).toBe(true);
    expect(store.isChildAllowed('Grid', 'PageContainer')).toBe(true);
  });

  it('白名单只放行列出的类型', () => {
    const store = setup([{ type: 'Row', childTypes: ['Col'] }]);
    expect(store.isChildAllowed('Row', 'Col')).toBe(true);
    expect(store.isChildAllowed('Row', 'Input')).toBe(false);
  });

  it('哨兵禁止所有子组件，组合组件也不例外', () => {
    const store = setup([{ type: 'Input', childTypes: [NO_CHILD_COMPONENT_TYPE] }]);
    expect(store.isChildAllowed('Input', 'Text')).toBe(false);
    expect(store.isChildAllowed('Input', 'Composite')).toBe(false);
  });

  it('未注册的父组件不限制', () => {
    const store = setup([]);
    expect(store.isChildAllowed('Unknown', 'Input')).toBe(true);
  });
});
