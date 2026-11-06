import { describe, expect, it } from 'vitest';
import { effect, ref } from 'vue';
import { createConfigCache } from '../../packages/components/src/FreeRender/configCache';

function createHarness() {
  const a = ref(1);
  const b = ref(2);
  let calls = 0;
  const cache = createConfigCache((elementId) => {
    calls += 1;
    return { props: { value: elementId === 'a' ? a.value : b.value } } as any;
  });
  return { a, b, cache, calls: () => calls };
}

describe('createConfigCache', () => {
  it('同输入命中缓存：同一对象引用，解析只跑一次', () => {
    const harness = createHarness();
    const first = harness.cache.get('a');
    const second = harness.cache.get('a');

    expect(harness.calls()).toBe(1);
    expect(second).toBe(first);
  });

  it('无关元素 / 无关接口的变化不触发重算', () => {
    const harness = createHarness();
    harness.cache.get('a');
    harness.cache.get('b');
    expect(harness.calls()).toBe(2);

    harness.b.value = 20;
    harness.cache.get('a');
    expect(harness.calls()).toBe(2);
  });

  it('自身依赖变化后重算并返回新对象', () => {
    const harness = createHarness();
    const before = harness.cache.get('a');

    harness.a.value = 5;
    const after = harness.cache.get('a');

    expect(harness.calls()).toBe(2);
    expect(after).not.toBe(before);
    expect((after.props as any).value).toBe(5);
  });

  it('放进 effect（模拟渲染）时，只有自己的依赖变化才会重跑', () => {
    const harness = createHarness();
    let renders = 0;
    const stop = effect(() => {
      renders += 1;
      harness.cache.get('a');
    });
    expect(renders).toBe(1);

    harness.b.value = 9;
    expect(renders).toBe(1);

    harness.a.value = 9;
    expect(renders).toBe(2);
    stop();
  });

  it('prune 清掉已删除元素，保留仍在树里的元素', () => {
    const harness = createHarness();
    harness.cache.get('a');
    harness.cache.get('b');
    expect(harness.cache.size()).toBe(2);

    harness.cache.prune(new Set(['a']));
    expect(harness.cache.size()).toBe(1);

    // 保留的元素仍可命中缓存
    harness.cache.get('a');
    expect(harness.calls()).toBe(2);

    // 被清掉的元素重新解析
    harness.cache.get('b');
    expect(harness.calls()).toBe(3);
  });
});
