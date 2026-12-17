import { describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { runActions } from '../../packages/components/src/events/dispatcher';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * `setVariable` 动作会把数字字符串还原成数字；19 位雪花 ID 超出
 * Number.MAX_SAFE_INTEGER，转数字丢精度后接口按错误 tenantId 查询，
 * 后端报「当前租户未配置场站」。ID 必须保持字符串。
 */
describe('setVariable 值类型还原', () => {
  const setup = () => {
    setActivePinia(createPinia());
    const store = useVariableStore();
    store.syncVariables([
      { name: 'form', type: 'object', description: '', defaultValue: { unitTenantId: '', page: 1 } } as any,
    ]);
    return store;
  };

  const setValue = (store: ReturnType<typeof useVariableStore>, value: string) =>
    runActions([{ type: 'setVariable', params: { path: 'form.unitTenantId', value } }], {
      $event: undefined,
      apis: {},
      vars: store.values,
    });

  it('19 位 ID 字符串不转数字', async () => {
    const store = setup();
    await setValue(store, '1805493152522518530');
    expect(store.values.form.unitTenantId).toBe('1805493152522518530');
  });

  it('不安全整数保持字符串', async () => {
    const store = setup();
    await setValue(store, '9007199254740993');
    expect(store.values.form.unitTenantId).toBe('9007199254740993');
  });

  it('安全整数仍还原成数字', async () => {
    const store = setup();
    await setValue(store, '123');
    expect(store.values.form.unitTenantId).toBe(123);
  });

  it('布尔和 null 保持不变', async () => {
    const store = setup();
    await setValue(store, 'true');
    expect(store.values.form.unitTenantId).toBe(true);
    await setValue(store, 'null');
    expect(store.values.form.unitTenantId).toBe(null);
  });
});
