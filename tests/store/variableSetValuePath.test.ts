import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * `setVariable` 动作写点号路径必须落到嵌套字段。
 *
 * 踩过的坑：`setValue` 对字符串只做 `values[name] = value`，
 * 于是 `'searchParams.page'` 变成了 `values['searchParams.page']` 这个幽灵键，
 * `values.searchParams.page` 一点没改 —— 表现为「清空下拉已选值」「改表单嵌套字段」全部无效，
 * 而且不报错。单段路径（`overlay_1_visible`）反而正常，所以长期没被发现。
 */
describe('variableStore.setValue 路径写入', () => {
  const setup = () => {
    setActivePinia(createPinia());
    const store = useVariableStore();
    store.syncVariables([
      { name: 'searchParams', type: 'object', description: '', defaultValue: { page: 1, list: ['a'] } } as any,
    ]);
    return store;
  };

  it('点号路径写嵌套字段', () => {
    const store = setup();
    store.setValue('searchParams.page', 3);
    expect(store.values.searchParams.page).toBe(3);
  });

  it('点号路径清空数组（联动清下游）', () => {
    const store = setup();
    store.setValue('searchParams.list', []);
    expect(store.values.searchParams.list).toEqual([]);
  });

  it('不再产生带点的幽灵键', () => {
    const store = setup();
    store.setValue('searchParams.page', 5);
    expect(Object.prototype.hasOwnProperty.call(store.values, 'searchParams.page')).toBe(false);
  });

  it('单段路径照旧', () => {
    const store = setup();
    store.setValue('flat', 1);
    expect(store.values.flat).toBe(1);
  });

  it('数组路径照旧', () => {
    const store = setup();
    store.setValue(['searchParams', 'page'], 9);
    expect(store.values.searchParams.page).toBe(9);
  });

  it('空路径不写', () => {
    const store = setup();
    store.setValue('   ', 1);
    expect(store.values['']).toBeUndefined();
  });
});
