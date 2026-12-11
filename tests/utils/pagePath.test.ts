import { describe, expect, it } from 'vitest';
import { buildPagePathUrl, checkPagePath, normalizePagePath } from '../../packages/utils/src/pagePath';

/**
 * 页面访问路径的规范化。**前后端必须逐字一致**（后端用它生成 path_norm 做唯一索引），
 * 所以规则要钉死在测试里。
 */
describe('normalizePagePath', () => {
  it('转小写：原项目的 Positon-overview 也能命中', () => {
    expect(normalizePagePath('Positon-overview')).toBe('positon-overview');
  });

  it('去首尾斜杠、合并连续斜杠', () => {
    expect(normalizePagePath('/home/')).toBe('home');
    expect(normalizePagePath('a//b')).toBe('a/b');
    expect(normalizePagePath('  /a/b/  ')).toBe('a/b');
  });

  it('多段保持层级', () => {
    expect(normalizePagePath('/spot-trade/spot-trade-decision/comparison')).toBe(
      'spot-trade/spot-trade-decision/comparison',
    );
  });

  it('空值归一为空串', () => {
    expect(normalizePagePath(undefined)).toBe('');
    expect(normalizePagePath(null)).toBe('');
    expect(normalizePagePath('   ')).toBe('');
  });
});

describe('checkPagePath', () => {
  it('合法路径通过并给出规范化值', () => {
    const r = checkPagePath('private-data-management/unit-electricity');
    expect(r.ok).toBe(true);
    expect(r.normalized).toBe('private-data-management/unit-electricity');
  });

  it('空路径不通过（留空应走「未配置」而不是空串）', () => {
    expect(checkPagePath('').ok).toBe(false);
    expect(checkPagePath('   ').ok).toBe(false);
  });

  it('非法字符拒绝', () => {
    expect(checkPagePath('a b').ok).toBe(false);
    expect(checkPagePath('中文路径').ok).toBe(false);
    expect(checkPagePath('a?b').ok).toBe(false);
  });

  it('拒绝路径穿越段', () => {
    expect(checkPagePath('a/../b').ok).toBe(false);
    expect(checkPagePath('./a').ok).toBe(false);
  });

  it('大小写混排合法（原文保留、规范化小写）', () => {
    const r = checkPagePath('Long-Term-Trade');
    expect(r.ok).toBe(true);
    expect(r.normalized).toBe('long-term-trade');
  });

  it('超长拒绝', () => {
    expect(checkPagePath('a'.repeat(256)).ok).toBe(false);
    expect(checkPagePath('a'.repeat(255)).ok).toBe(true);
  });

  it('a//b 规范化后没有空段，算通过', () => {
    const r = checkPagePath('a//b');
    expect(r.ok).toBe(true);
    expect(r.normalized).toBe('a/b');
  });
});

describe('buildPagePathUrl', () => {
  it('模块 + 路径拼出完整地址', () => {
    expect(buildPagePathUrl('new-energy-shaanxi', 'Long-Term-Trade/Positon-overview')).toBe(
      '/new-energy-shaanxi/long-term-trade/positon-overview',
    );
  });

  it('缺任一一段都返回空串（此时不能用路径访问）', () => {
    expect(buildPagePathUrl('', 'home')).toBe('');
    expect(buildPagePathUrl('mod', '')).toBe('');
    expect(buildPagePathUrl(undefined, undefined)).toBe('');
  });
});
