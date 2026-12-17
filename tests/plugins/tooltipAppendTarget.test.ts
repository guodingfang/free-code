import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveTooltipAppendTarget } from '../../packages/plugins/src/echarts/tooltip';

/** 判断某节点是否在 fullscreen 元素内；测试里用最小对象模拟 contains */
const makeFullscreenElement = (child: HTMLElement): HTMLElement =>
  ({ contains: (node: Element | null) => node === child }) as unknown as HTMLElement;

describe('resolveTooltipAppendTarget', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('图表在全屏元素内时挂到全屏元素', () => {
    const chartDom = {} as HTMLElement;
    const fullscreen = makeFullscreenElement(chartDom);
    const body = {} as HTMLElement;
    vi.stubGlobal('document', { fullscreenElement: fullscreen, body });
    expect(resolveTooltipAppendTarget(chartDom)).toBe(fullscreen);
  });

  it('未全屏或全屏的是别的子树时挂到 body', () => {
    const chartDom = {} as HTMLElement;
    const body = {} as HTMLElement;
    vi.stubGlobal('document', { fullscreenElement: null, body });
    expect(resolveTooltipAppendTarget(chartDom)).toBe(body);
    vi.stubGlobal('document', {
      fullscreenElement: makeFullscreenElement({} as HTMLElement),
      body,
    });
    expect(resolveTooltipAppendTarget(chartDom)).toBe(body);
  });

  it('没有 document（SSR）时返回 undefined，由 ECharts 回落容器内渲染', () => {
    expect(resolveTooltipAppendTarget(null)).toBeUndefined();
  });
});
