import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { createRegistryResolver, preloadComponentTypes } from '../../packages/components/src/FreeRender/registry';

describe('组件预加载', () => {
  it('预加载完成后新解析器直接返回同步组件，不再包 defineAsyncComponent', async () => {
    const Fake = defineComponent({ setup: () => () => h('div', 'fake') });
    const components = { Fake: async () => Fake } as any;
    const resolver = createRegistryResolver(components, {});

    await preloadComponentTypes(['Fake'], components);
    expect(createRegistryResolver(components, {}).resolveComponent('Fake')).toBe(Fake);
    expect(resolver.resolveComponent('Fake')).toBe(Fake);
  });

  it('同一解析器解析过的类型不会因预加载完成而换成另一个组件（否则整棵重挂）', async () => {
    const Fake = defineComponent({ setup: () => () => h('div', 'fake') });
    const components = { Fake: async () => Fake } as any;
    const before = createRegistryResolver(components, {});
    const wrapper = before.resolveComponent('Fake');
    expect(wrapper).not.toBe(Fake);

    await preloadComponentTypes(['Fake'], components);
    expect(before.resolveComponent('Fake')).toBe(wrapper);
  });

  it('未知类型 / 加载失败不阻塞其余组件预加载', async () => {
    const Good = defineComponent({ setup: () => () => h('div', 'good') });
    const components = {
      Broken: async () => {
        throw new Error('chunk missing');
      },
      Good: async () => Good,
    } as any;
    const resolver = createRegistryResolver(components, {});
    await expect(preloadComponentTypes(['Unknown', 'Broken', 'Good'], components)).resolves.toBeUndefined();
    expect(resolver.resolveComponent('Good')).toBe(Good);
  });
});
