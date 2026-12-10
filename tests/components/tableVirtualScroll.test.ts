import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIRTUAL_SCROLL_THRESHOLD,
  resolveVirtualScrollThreshold,
  resolveVirtualYConfig,
} from '../../packages/components/src/Scene/TablePro/virtualScroll';

/**
 * 虚拟滚动（vxe `virtualYConfig`）。三条硬约束写错就是「开了没效果」或控制台报错：
 * gt 必须显式给、必须有高度、展开列冲突。
 */
describe('resolveVirtualScrollThreshold', () => {
  it('非负数取整保留', () => {
    expect(resolveVirtualScrollThreshold(0)).toBe(0);
    expect(resolveVirtualScrollThreshold(50)).toBe(50);
    expect(resolveVirtualScrollThreshold(99.7)).toBe(99);
  });

  it('缺省 / 负数 / 非数字回落默认值', () => {
    expect(resolveVirtualScrollThreshold(undefined)).toBe(DEFAULT_VIRTUAL_SCROLL_THRESHOLD);
    expect(resolveVirtualScrollThreshold('')).toBe(DEFAULT_VIRTUAL_SCROLL_THRESHOLD);
    expect(resolveVirtualScrollThreshold(-1)).toBe(DEFAULT_VIRTUAL_SCROLL_THRESHOLD);
    expect(resolveVirtualScrollThreshold('abc')).toBe(DEFAULT_VIRTUAL_SCROLL_THRESHOLD);
  });
});

describe('resolveVirtualYConfig', () => {
  it('关闭时返回 undefined（不挂 prop，保持原有渲染）', () => {
    expect(resolveVirtualYConfig({ enabled: false, hasHeight: true })).toBeUndefined();
    expect(resolveVirtualYConfig({ enabled: undefined, hasHeight: true })).toBeUndefined();
  });

  it('只认 true，字符串 "true" 不算（面板值被手改也不误开）', () => {
    expect(resolveVirtualYConfig({ enabled: 'true', hasHeight: true })).toBeUndefined();
  });

  it('开启且满足条件时给出显式 gt（vxe 用 gt > -1 判定，缺省等于关闭）', () => {
    expect(resolveVirtualYConfig({ enabled: true, threshold: 200, hasHeight: true })).toEqual({
      enabled: true,
      gt: 200,
    });
  });

  it('阈值 0 = 始终启用', () => {
    expect(resolveVirtualYConfig({ enabled: true, threshold: 0, hasHeight: true })).toEqual({ enabled: true, gt: 0 });
  });

  it('没有高度时不启用（vxe 会报 reqSupportProp 且不虚拟化）', () => {
    expect(resolveVirtualYConfig({ enabled: true, hasHeight: false })).toBeUndefined();
  });

  it('有展开列时不启用（vxe 展开与虚拟滚动冲突）', () => {
    expect(resolveVirtualYConfig({ enabled: true, hasHeight: true, hasExpandColumn: true })).toBeUndefined();
  });

  it('阈值非法时用默认值而不是关闭', () => {
    expect(resolveVirtualYConfig({ enabled: true, threshold: 'x', hasHeight: true })).toEqual({
      enabled: true,
      gt: DEFAULT_VIRTUAL_SCROLL_THRESHOLD,
    });
  });
});
