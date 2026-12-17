import { describe, expect, it } from 'vitest';
import {
  elementByDataId,
  normalizeFullscreenTargetMode,
  resolveFullscreenTargetSpec,
} from '../../packages/components/src/Functional/FullscreenButton/target';

describe('全屏目标解析', () => {
  it('默认与未知值按页面根节点处理', () => {
    expect(normalizeFullscreenTargetMode(undefined)).toBe('page');
    expect(normalizeFullscreenTargetMode('anything')).toBe('page');
    expect(normalizeFullscreenTargetMode('element')).toBe('element');
    expect(normalizeFullscreenTargetMode('document')).toBe('document');
  });

  it('页面根节点取页面第一个根元素', () => {
    expect(resolveFullscreenTargetSpec('page', 'ignored', 'root-1')).toEqual({ type: 'element', id: 'root-1' });
    expect(resolveFullscreenTargetSpec('page', '', '')).toBeNull();
  });

  it('指定元素使用元素 id，空值不回落文档', () => {
    expect(resolveFullscreenTargetSpec('element', ' div-1 ', 'root-1')).toEqual({ type: 'element', id: 'div-1' });
    expect(resolveFullscreenTargetSpec('element', '', 'root-1')).toBeNull();
  });

  it('整个窗口直接返回 document 目标', () => {
    expect(resolveFullscreenTargetSpec('document', '', '')).toEqual({ type: 'document' });
  });

  it('无 document 环境查元素返回 null', () => {
    expect(elementByDataId('div-1')).toBeNull();
  });
});
